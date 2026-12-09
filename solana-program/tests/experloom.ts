import * as anchor from "@coral-xyz/anchor";
import { Program, BN } from "@coral-xyz/anchor";
import { Keypair, PublicKey, SystemProgram, LAMPORTS_PER_SOL } from "@solana/web3.js";
import {
  createMint, getOrCreateAssociatedTokenAccount, mintTo, getAccount,
  getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import { expect } from "chai";
import { createHash } from "crypto";
import idl from "../target/idl/experloom.json";

const U = 1_000_000; // 6-decimals test USDC
const usdc = (n: number) => new BN(n * U);
const hash = (s: string) => Array.from(createHash("sha256").update(s).digest());

async function expectErr(p: Promise<any>, code: string) {
  try { await p; } catch (e: any) {
    const s = String(e?.error?.errorCode?.code || e?.message || e);
    expect(s).to.include(code);
    return;
  }
  throw new Error(`expected ${code}`);
}

describe("experloom", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = new Program(idl as anchor.Idl, provider) as Program<any>;
  const conn = provider.connection;
  const admin = (provider.wallet as anchor.Wallet).payer;

  const treasury = Keypair.generate();
  const company = Keypair.generate();  // robotics team
  const alice = Keypair.generate();    // contributor / creator
  const bob = Keypair.generate();      // experience buyer / reseller
  let mint: PublicKey;
  const ata: Record<string, PublicKey> = {};
  const [configPda] = PublicKey.findProgramAddressSync([Buffer.from("config")], program.programId);
  const bal = async (k: string) => Number((await getAccount(conn, ata[k])).amount) / U;

  before(async () => {
    for (const kp of [treasury, company, alice, bob]) {
      const sig = await conn.requestAirdrop(kp.publicKey, 5 * LAMPORTS_PER_SOL);
      await conn.confirmTransaction(sig, "confirmed");
    }
    mint = await createMint(conn, admin, admin.publicKey, null, 6);
    for (const [name, kp] of [["treasury", treasury], ["company", company], ["alice", alice], ["bob", bob]] as const) {
      ata[name] = (await getOrCreateAssociatedTokenAccount(conn, admin, mint, kp.publicKey)).address;
    }
    await mintTo(conn, admin, mint, ata.company, admin, 1000 * U);
    await mintTo(conn, admin, mint, ata.bob, admin, 1000 * U);
  });

  const programData = PublicKey.findProgramAddressSync([program.programId.toBuffer()], new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111"))[0];
  it("init config is restricted to the upgrade authority", async () => {
    const intruder = Keypair.generate();
    const sig = await conn.requestAirdrop(intruder.publicKey, LAMPORTS_PER_SOL);
    await conn.confirmTransaction(sig, "confirmed");
    await expectErr(
      program.methods.initConfig(1000, 2000, 1000)
        .accounts({ authority: intruder.publicKey, admin: intruder.publicKey, treasury: intruder.publicKey, config: configPda, program: program.programId, programData } as any)
        .signers([intruder]).rpc(),
      "Unauthorized");
  });

  it("init config: 10% fee, 20% min request margin, 10% max royalty", async () => {
    await program.methods.initConfig(1000, 2000, 1000)
      .accounts({ authority: admin.publicKey, admin: admin.publicKey, treasury: treasury.publicKey, config: configPda, program: program.programId, programData } as any)
      .rpc();
    const c = await program.account.config.fetch(configPda);
    expect(c.feeBps).to.eq(1000);
  });

  // ───────── track 1: paid request ─────────
  const reqId = new BN(1);
  const reqPda = () => PublicKey.findProgramAddressSync(
    [Buffer.from("request"), company.publicKey.toBuffer(), reqId.toArrayLike(Buffer, "le", 8)], program.programId)[0];
  const subPda = (h: number[]) => PublicKey.findProgramAddressSync(
    [Buffer.from("sub"), reqPda().toBuffer(), Buffer.from(h)], program.programId)[0];

  it("rejects a request whose buyer price doesn't cover reward + margin", async () => {
    await expectErr(
      program.methods.createRequest(reqId, usdc(17), usdc(15), 3, "ipfs://brief")
        .accounts({ payer: admin.publicKey, buyer: company.publicKey, mint, buyerAta: ata.company })
        .signers([company]).rpc(),
      "MarginTooLow");
  });

  it("company escrows 3 × $40 for items paying contributors $20", async () => {
    await program.methods.createRequest(reqId, usdc(40), usdc(20), 3, "ipfs://korean-kitchen-brief")
      .accounts({ payer: admin.publicKey, buyer: company.publicKey, mint, buyerAta: ata.company })
      .signers([company]).rpc();
    const vault = getAssociatedTokenAddressSync(mint, reqPda(), true);
    expect(Number((await getAccount(conn, vault)).amount) / U).to.eq(120);
    expect(await bal("company")).to.eq(880);
  });

  it("alice submits; the same file twice is impossible", async () => {
    const h = hash("clip-1");
    await program.methods.submit(h, "ipfs://clip-1")
      .accounts({ payer: admin.publicKey, contributor: alice.publicKey, request: reqPda() })
      .signers([alice]).rpc();
    let dup = false;
    try {
      await program.methods.submit(h, "ipfs://clip-1-again")
        .accounts({ payer: admin.publicKey, contributor: alice.publicKey, request: reqPda() })
        .signers([alice]).rpc();
    } catch { dup = true; }
    expect(dup).to.eq(true);
  });

  it("approval pays alice $20 and the platform $20 spread", async () => {
    const vault = getAssociatedTokenAddressSync(mint, reqPda(), true);
    await program.methods.approveSubmission()
      .accounts({
        reviewer: company.publicKey, config: configPda, request: reqPda(), submission: subPda(hash("clip-1")),
        vault, contributorAta: ata.alice, treasuryAta: ata.treasury, tokenProgram: TOKEN_PROGRAM_ID,
      }).signers([company]).rpc();
    expect(await bal("alice")).to.eq(20);
    expect(await bal("treasury")).to.eq(20);
    const s = await program.account.submission.fetch(subPda(hash("clip-1")));
    expect(s.status).to.eq(1);
  });

  it("sovereignty: alice withdraws a pending submission, it can't be approved", async () => {
    const h = hash("clip-2");
    await program.methods.submit(h, "ipfs://clip-2")
      .accounts({ payer: admin.publicKey, contributor: alice.publicKey, request: reqPda() }).signers([alice]).rpc();
    await program.methods.withdrawSubmission()
      .accounts({ contributor: alice.publicKey, submission: subPda(h) }).signers([alice]).rpc();
    const vault = getAssociatedTokenAddressSync(mint, reqPda(), true);
    await expectErr(program.methods.approveSubmission()
      .accounts({
        reviewer: company.publicKey, config: configPda, request: reqPda(), submission: subPda(h),
        vault, contributorAta: ata.alice, treasuryAta: ata.treasury, tokenProgram: TOKEN_PROGRAM_ID,
      }).signers([company]).rpc(), "NotPending");
  });

  it("strangers can't approve", async () => {
    const h = hash("clip-3");
    await program.methods.submit(h, "ipfs://clip-3")
      .accounts({ payer: admin.publicKey, contributor: alice.publicKey, request: reqPda() }).signers([alice]).rpc();
    const vault = getAssociatedTokenAddressSync(mint, reqPda(), true);
    await expectErr(program.methods.approveSubmission()
      .accounts({
        reviewer: bob.publicKey, config: configPda, request: reqPda(), submission: subPda(h),
        vault, contributorAta: ata.alice, treasuryAta: ata.treasury, tokenProgram: TOKEN_PROGRAM_ID,
      }).signers([bob]).rpc(), "Unauthorized");
  });

  it("company closes the request and recovers the unspent $80", async () => {
    const vault = getAssociatedTokenAddressSync(mint, reqPda(), true);
    await program.methods.closeRequest()
      .accounts({ buyer: company.publicKey, request: reqPda(), vault, buyerAta: ata.company, tokenProgram: TOKEN_PROGRAM_ID })
      .signers([company]).rpc();
    expect(await bal("company")).to.eq(960);
  });

  // ───────── track 2: any experience ─────────
  const expId = new BN(7);
  const expPda = PublicKey.findProgramAddressSync(
    [Buffer.from("experience"), alice.publicKey.toBuffer(), expId.toArrayLike(Buffer, "le", 8)], program.programId)[0];
  const licPda = (buyer: PublicKey, tier: number) => PublicKey.findProgramAddressSync(
    [Buffer.from("license"), expPda.toBuffer(), buyer.toBuffer(), Buffer.from([tier])], program.programId)[0];
  const ALL = 0b1111;

  it("alice registers an experience: sale $100, licenses $10/$30/$5, 5% royalty", async () => {
    await program.methods.createExperience(expId, hash("the-feel-of-the-clay"), "ipfs://clay", usdc(100),
      [usdc(10), usdc(30), usdc(5)], 500, ALL)
      .accounts({ payer: admin.publicKey, registrar: alice.publicKey, creator: alice.publicKey, mint })
      .signers([alice]).rpc();
    const e = await program.account.experience.fetch(expPda);
    expect(e.creator.toBase58()).to.eq(alice.publicKey.toBase58());
  });

  it("bob buys a commercial license: $27 to alice, $3 fee", async () => {
    await program.methods.buyLicense(1, usdc(30))
      .accounts({
        payer: admin.publicKey, buyer: bob.publicKey, config: configPda, experience: expPda, license: licPda(bob.publicKey, 1),
        buyerAta: ata.bob, ownerAta: ata.alice, creatorAta: ata.alice, treasuryAta: ata.treasury,
      }).signers([bob]).rpc();
    expect(await bal("alice")).to.eq(47);
    expect(await bal("treasury")).to.eq(23);
    const l = await program.account.license.fetch(licPda(bob.publicKey, 1));
    expect(l.tier).to.eq(1);
  });

  it("bob buys ownership for $100: $90 to alice, $10 fee; creator stays alice", async () => {
    await program.methods.buyExperience(usdc(100))
      .accounts({
        buyer: bob.publicKey, config: configPda, experience: expPda,
        buyerAta: ata.bob, sellerAta: ata.alice, creatorAta: ata.alice, treasuryAta: ata.treasury, tokenProgram: TOKEN_PROGRAM_ID,
      }).signers([bob]).rpc();
    const e = await program.account.experience.fetch(expPda);
    expect(e.owner.toBase58()).to.eq(bob.publicKey.toBase58());
    expect(e.creator.toBase58()).to.eq(alice.publicKey.toBase58());
    expect(await bal("alice")).to.eq(137);
    expect(await bal("treasury")).to.eq(33);
  });

  it("resale at $200: $20 fee, $10 royalty to alice, $170 to bob", async () => {
    await program.methods.setTerms(usdc(200), [usdc(10), usdc(30), usdc(5)])
      .accounts({ owner: bob.publicKey, experience: expPda }).signers([bob]).rpc();
    await program.methods.buyExperience(usdc(200))
      .accounts({
        buyer: company.publicKey, config: configPda, experience: expPda,
        buyerAta: ata.company, sellerAta: ata.bob, creatorAta: ata.alice, treasuryAta: ata.treasury, tokenProgram: TOKEN_PROGRAM_ID,
      }).signers([company]).rpc();
    expect(await bal("alice")).to.eq(147);
    expect(await bal("bob")).to.eq(1000 - 30 - 100 + 170);
    expect(await bal("treasury")).to.eq(53);
  });

  it("only the creator controls consent, even after selling ownership", async () => {
    await expectErr(program.methods.setConsent(ALL, true)
      .accounts({ creator: company.publicKey, experience: expPda }).signers([company]).rpc(), "");
    await program.methods.setConsent(ALL, true)
      .accounts({ creator: alice.publicKey, experience: expPda }).signers([alice]).rpc();
    await expectErr(program.methods.buyLicense(0, usdc(10))
      .accounts({
        payer: admin.publicKey, buyer: bob.publicKey, config: configPda, experience: expPda, license: licPda(bob.publicKey, 0),
        buyerAta: ata.bob, ownerAta: ata.company, creatorAta: ata.alice, treasuryAta: ata.treasury,
      }).signers([bob]).rpc(), "ConsentRevoked");
  });

  it("narrowed consent: no commercial use once the creator removes it", async () => {
    await program.methods.setConsent(0b0101, false) // research + eval only
      .accounts({ creator: alice.publicKey, experience: expPda }).signers([alice]).rpc();
    await expectErr(program.methods.buyLicense(1, usdc(30))
      .accounts({
        payer: admin.publicKey, buyer: treasury.publicKey, config: configPda, experience: expPda, license: licPda(treasury.publicKey, 1),
        buyerAta: ata.treasury, ownerAta: ata.company, creatorAta: ata.alice, treasuryAta: ata.treasury,
      }).signers([treasury]).rpc(), "UseNotAllowed");
  });

  // ───────── integration additions ─────────
  it("approve_direct: buyer pays an off-chain submission in one tx; same file can't be paid twice", async () => {
    const id = new BN(2);
    const [req] = PublicKey.findProgramAddressSync([Buffer.from("request"), company.publicKey.toBuffer(), id.toArrayLike(Buffer, "le", 8)], program.programId);
    await program.methods.createRequest(id, usdc(12), usdc(10), 2, "ipfs://b2")
      .accounts({ payer: admin.publicKey, buyer: company.publicKey, mint, buyerAta: ata.company }).signers([company]).rpc();
    const vault = getAssociatedTokenAddressSync(mint, req, true);
    const h = hash("direct-1");
    const before = await bal("alice");
    const call = () => program.methods.approveDirect(h, "ipfs://manifest")
      .accounts({ payer: admin.publicKey, reviewer: company.publicKey, config: configPda, request: req, contributor: alice.publicKey,
        vault, contributorAta: ata.alice, treasuryAta: ata.treasury, tokenProgram: TOKEN_PROGRAM_ID })
      .signers([company]).rpc();
    await call();
    expect(await bal("alice")).to.eq(before + 10);
    let dup = false; try { await call(); } catch { dup = true; }
    expect(dup).to.eq(true);
  });

  it("admin registers an experience on behalf of a creator; strangers cannot", async () => {
    const id = new BN(99);
    const [e] = PublicKey.findProgramAddressSync([Buffer.from("experience"), bob.publicKey.toBuffer(), id.toArrayLike(Buffer, "le", 8)], program.programId);
    await expectErr(program.methods.createExperience(id, hash("x"), "u", usdc(1), [usdc(1), usdc(1), usdc(1)], 0, ALL)
      .accounts({ payer: admin.publicKey, registrar: company.publicKey, creator: bob.publicKey, mint }).signers([company]).rpc(), "Unauthorized");
    await program.methods.createExperience(id, hash("x"), "u", usdc(1), [usdc(1), usdc(1), usdc(1)], 0, ALL)
      .accounts({ payer: admin.publicKey, registrar: admin.publicKey, creator: bob.publicKey, mint }).rpc();
    const acc = await program.account.experience.fetch(e);
    expect(acc.creator.toBase58()).to.eq(bob.publicKey.toBase58());
    // only bob (creator) can change consent, not the admin who registered it
    await expectErr(program.methods.setConsent(0, true).accounts({ creator: admin.publicKey, experience: e }).rpc(), "");
    // transfer_ownership by the owner (bob) to company
    await program.methods.transferOwnership(company.publicKey).accounts({ owner: bob.publicKey, experience: e }).signers([bob]).rpc();
    expect((await program.account.experience.fetch(e)).owner.toBase58()).to.eq(company.publicKey.toBase58());
  });

  // ───────── native SOL ─────────
  const SOL = SystemProgram.programId; // NATIVE_SOL marker
  const lam = (n: number) => new BN(Math.round(n * LAMPORTS_PER_SOL));
  const solBal = async (k: PublicKey) => (await conn.getBalance(k)) / LAMPORTS_PER_SOL;

  it("SOL task: company escrows SOL; approval pays a zero-balance contributor in plain SOL; close refunds the rest", async () => {
    const carol = Keypair.generate(); // brand-new wallet, 0 SOL: proves sponsored UX works
    const id = new BN(500);
    const [req] = PublicKey.findProgramAddressSync([Buffer.from("request"), company.publicKey.toBuffer(), id.toArrayLike(Buffer, "le", 8)], program.programId);
    await expectErr(program.methods.createRequestSol(id, lam(0.11), lam(0.1), 3, "ipfs://sol-brief")
      .accounts({ payer: admin.publicKey, buyer: company.publicKey, config: configPda }).signers([company]).rpc(), "MarginTooLow");
    const c0 = await solBal(company.publicKey);
    await program.methods.createRequestSol(id, lam(0.12), lam(0.1), 3, "ipfs://sol-brief")
      .accounts({ payer: admin.publicKey, buyer: company.publicKey, config: configPda }).signers([company]).rpc();
    expect(c0 - await solBal(company.publicKey)).to.be.closeTo(0.36, 1e-9); // admin paid the rent + fee
    const t0 = await solBal(treasury.publicKey);
    const h = hash("sol-sub-1");
    const [sub] = PublicKey.findProgramAddressSync([Buffer.from("sub"), req.toBuffer(), Buffer.from(h)], program.programId);
    const approve = () => program.methods.approveDirectSol(h, "ipfs://m")
      .accounts({ payer: admin.publicKey, reviewer: company.publicKey, config: configPda, request: req, contributor: carol.publicKey, treasury: treasury.publicKey, submission: sub })
      .signers([company]).rpc();
    await approve();
    expect(await solBal(carol.publicKey)).to.be.closeTo(0.1, 1e-9);
    expect(await solBal(treasury.publicKey) - t0).to.be.closeTo(0.02, 1e-9);
    let dup = false; try { await approve(); } catch { dup = true; }
    expect(dup).to.eq(true);
    // wrong treasury is refused
    const h2 = hash("sol-sub-2");
    const [sub2] = PublicKey.findProgramAddressSync([Buffer.from("sub"), req.toBuffer(), Buffer.from(h2)], program.programId);
    await expectErr(program.methods.approveDirectSol(h2, "ipfs://m")
      .accounts({ payer: admin.publicKey, reviewer: company.publicKey, config: configPda, request: req, contributor: carol.publicKey, treasury: bob.publicKey, submission: sub2 })
      .signers([company]).rpc(), "WrongRecipient");
    const c1 = await solBal(company.publicKey);
    await program.methods.closeRequestSol().accounts({ buyer: company.publicKey, request: req }).signers([company]).rpc();
    expect(await solBal(company.publicKey) - c1).to.be.closeTo(0.24, 1e-9);
    expect((await program.account.request.fetch(req)).open).to.eq(false);
  });

  it("SOL experience: license and ownership pay the creator in SOL; resale routes royalty; SPL calls are refused", async () => {
    const dave = Keypair.generate(); // creator with 0 SOL
    const id = new BN(501);
    const [e] = PublicKey.findProgramAddressSync([Buffer.from("experience"), dave.publicKey.toBuffer(), id.toArrayLike(Buffer, "le", 8)], program.programId);
    await expectErr(program.methods.createExperience(id, hash("sol-x"), "u", lam(1), [lam(0.1), lam(0.2), lam(0.05)], 500, ALL)
      .accounts({ payer: admin.publicKey, registrar: admin.publicKey, creator: dave.publicKey, mint: bob.publicKey }).rpc(), "BadMint");
    await program.methods.createExperience(id, hash("sol-x"), "u", lam(1), [lam(0.1), lam(0.2), lam(0.05)], 500, ALL)
      .accounts({ payer: admin.publicKey, registrar: admin.publicKey, creator: dave.publicKey, mint: SOL }).rpc();
    const lic = (buyer: PublicKey, tier: number) => PublicKey.findProgramAddressSync([Buffer.from("license"), e.toBuffer(), buyer.toBuffer(), Buffer.from([tier])], program.programId)[0];
    // SPL instruction cannot be used against a SOL-priced experience
    await expectErr(program.methods.buyLicense(1, usdc(1))
      .accounts({ payer: admin.publicKey, buyer: bob.publicKey, config: configPda, experience: e, license: lic(bob.publicKey, 1),
        buyerAta: ata.bob, ownerAta: ata.alice, creatorAta: ata.alice, treasuryAta: ata.treasury }).signers([bob]).rpc(), "");
    const t0 = await solBal(treasury.publicKey);
    await program.methods.buyLicenseSol(1, lam(0.2))
      .accounts({ payer: admin.publicKey, buyer: bob.publicKey, config: configPda, experience: e, license: lic(bob.publicKey, 1),
        owner: dave.publicKey, creator: dave.publicKey, treasury: treasury.publicKey }).signers([bob]).rpc();
    expect(await solBal(dave.publicKey)).to.be.closeTo(0.18, 1e-9);
    expect(await solBal(treasury.publicKey) - t0).to.be.closeTo(0.02, 1e-9);
    // recipient spoofing is refused
    await expectErr(program.methods.buyExperienceSol(lam(1))
      .accounts({ buyer: bob.publicKey, config: configPda, experience: e, seller: bob.publicKey, creator: dave.publicKey, treasury: treasury.publicKey })
      .signers([bob]).rpc(), "");
    await program.methods.buyExperienceSol(lam(1))
      .accounts({ buyer: bob.publicKey, config: configPda, experience: e, seller: dave.publicKey, creator: dave.publicKey, treasury: treasury.publicKey })
      .signers([bob]).rpc();
    expect(await solBal(dave.publicKey)).to.be.closeTo(0.18 + 0.9, 1e-9);
    expect((await program.account.experience.fetch(e)).owner.toBase58()).to.eq(bob.publicKey.toBase58());
    // bob (owner, not creator) relists; company buys; dave gets 5% royalty
    await program.methods.setTerms(lam(2), [lam(0.1), lam(0.2), lam(0.05)]).accounts({ owner: bob.publicKey, experience: e }).signers([bob]).rpc();
    const b0 = await solBal(bob.publicKey), d0 = await solBal(dave.publicKey);
    await program.methods.buyExperienceSol(lam(2))
      .accounts({ buyer: company.publicKey, config: configPda, experience: e, seller: bob.publicKey, creator: dave.publicKey, treasury: treasury.publicKey })
      .signers([company]).rpc();
    expect(await solBal(dave.publicKey) - d0).to.be.closeTo(0.1, 1e-9);
    expect(await solBal(bob.publicKey) - b0).to.be.closeTo(1.7, 1e-9);
  });
});
