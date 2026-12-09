//! Experloom on Solana — human-data exchange.
//!
//! Two tracks share one program:
//!   1. Requests (paid tasks): an AI/robotics team escrows `buyer_price` per item,
//!      contributors submit, approval pays `reward` to the contributor and the
//!      spread (buyer_price - reward) to the platform treasury. The program enforces
//!      buyer_price >= reward * (1 + min_margin).
//!   2. Experiences (any experience): a person registers a knowledge asset. It can be
//!      sold (ownership moves, creator attribution never does) or licensed per tier.
//!      Every sale/license routes a platform fee and, on resale, a creator royalty.
//!
//! Data sovereignty: the *creator* (not the current owner) holds consent. Only the
//! creator can narrow allowed uses or revoke consent, which blocks all new sales and
//! licenses. Existing licenses stay on-chain as an auditable record.

use anchor_lang::prelude::*;
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer};
use crate::program::Experloom;

declare_id!("Ga5PYNfgJVZHaTpanoNoTTaThsecwhGhpHhisfJkuk6m");

pub const MAX_URI: usize = 200;
pub const BPS: u64 = 10_000;
pub const TIERS: usize = 3; // 0 = research, 1 = commercial training, 2 = evaluation

// Allowed-use bits a creator can grant.
pub const USE_RESEARCH: u8 = 1 << 0;
pub const USE_COMMERCIAL: u8 = 1 << 1;
pub const USE_EVAL: u8 = 1 << 2;
pub const USE_RESALE: u8 = 1 << 3;

pub const SUB_PENDING: u8 = 0;
pub const SUB_APPROVED: u8 = 1;
pub const SUB_REJECTED: u8 = 2;
pub const SUB_WITHDRAWN: u8 = 3;

/// `mint` value marking a request or experience priced in native SOL (lamports).
/// Native SOL is moved with the system program; no wrapped-SOL accounts are involved,
/// so contributors and creators receive plain SOL in their wallets.
pub const NATIVE_SOL: Pubkey = anchor_lang::solana_program::system_program::ID;

#[program]
pub mod experloom {
    use super::*;

    // ───────────────────────── config ─────────────────────────

    pub fn init_config(
        ctx: Context<InitConfig>,
        fee_bps: u16,
        min_margin_bps: u16,
        max_royalty_bps: u16,
    ) -> Result<()> {
        require!(fee_bps as u64 <= 3_000, ExError::FeeTooHigh);
        require!(max_royalty_bps as u64 <= 5_000, ExError::FeeTooHigh);
        let c = &mut ctx.accounts.config;
        c.admin = ctx.accounts.admin.key();
        c.treasury = ctx.accounts.treasury.key();
        c.fee_bps = fee_bps;
        c.min_margin_bps = min_margin_bps;
        c.max_royalty_bps = max_royalty_bps;
        c.bump = ctx.bumps.config;
        Ok(())
    }

    pub fn update_config(
        ctx: Context<UpdateConfig>,
        fee_bps: u16,
        min_margin_bps: u16,
        max_royalty_bps: u16,
        treasury: Pubkey,
        admin: Pubkey,
    ) -> Result<()> {
        require!(fee_bps as u64 <= 3_000, ExError::FeeTooHigh);
        require!(max_royalty_bps as u64 <= 5_000, ExError::FeeTooHigh);
        let c = &mut ctx.accounts.config;
        c.admin = admin;
        c.fee_bps = fee_bps;
        c.min_margin_bps = min_margin_bps;
        c.max_royalty_bps = max_royalty_bps;
        c.treasury = treasury;
        Ok(())
    }

    // ─────────────────── track 1: requests (paid tasks) ───────────────────

    pub fn create_request(
        ctx: Context<CreateRequest>,
        id: u64,
        buyer_price: u64,
        reward: u64,
        max_items: u32,
        uri: String,
    ) -> Result<()> {
        require!(uri.len() <= MAX_URI, ExError::UriTooLong);
        require!(reward > 0 && max_items > 0, ExError::BadAmount);
        // Buyer must pay at least reward * (1 + min_margin). Spread = platform margin.
        let floor = (reward as u128)
            .checked_mul(BPS as u128 + ctx.accounts.config.min_margin_bps as u128)
            .ok_or(ExError::Overflow)?
            / BPS as u128;
        require!(buyer_price as u128 >= floor, ExError::MarginTooLow);
        let total = buyer_price
            .checked_mul(max_items as u64)
            .ok_or(ExError::Overflow)?;

        let r = &mut ctx.accounts.request;
        r.buyer = ctx.accounts.buyer.key();
        r.mint = ctx.accounts.mint.key();
        r.id = id;
        r.buyer_price = buyer_price;
        r.reward = reward;
        r.max_items = max_items;
        r.submitted = 0;
        r.approved = 0;
        r.open = true;
        r.created_at = Clock::get()?.unix_timestamp;
        r.uri = uri;
        r.bump = ctx.bumps.request;

        token::transfer(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.buyer_ata.to_account_info(),
                    to: ctx.accounts.vault.to_account_info(),
                    authority: ctx.accounts.buyer.to_account_info(),
                },
            ),
            total,
        )?;
        emit!(RequestCreated { request: r.key(), buyer: r.buyer, buyer_price, reward, max_items });
        Ok(())
    }

    /// Contributor submits a piece of data. The PDA is keyed by the content hash, so
    /// the exact same file cannot be submitted twice to one request.
    pub fn submit(ctx: Context<Submit>, content_hash: [u8; 32], uri: String) -> Result<()> {
        require!(uri.len() <= MAX_URI, ExError::UriTooLong);
        let r = &mut ctx.accounts.request;
        require!(r.open, ExError::Closed);
        require!(r.approved < r.max_items, ExError::Full);
        r.submitted = r.submitted.checked_add(1).ok_or(ExError::Overflow)?;

        let s = &mut ctx.accounts.submission;
        s.request = r.key();
        s.contributor = ctx.accounts.contributor.key();
        s.content_hash = content_hash;
        s.status = SUB_PENDING;
        s.created_at = Clock::get()?.unix_timestamp;
        s.uri = uri;
        s.bump = ctx.bumps.submission;
        emit!(Submitted { request: s.request, submission: s.key(), contributor: s.contributor });
        Ok(())
    }

    /// Sovereignty: a contributor can pull a pending submission back.
    pub fn withdraw_submission(ctx: Context<WithdrawSubmission>) -> Result<()> {
        let s = &mut ctx.accounts.submission;
        require!(s.status == SUB_PENDING, ExError::NotPending);
        s.status = SUB_WITHDRAWN;
        Ok(())
    }

    /// Buyer (or platform admin acting as verifier) approves: contributor gets `reward`,
    /// treasury gets `buyer_price - reward`.
    pub fn approve_submission(ctx: Context<Review>) -> Result<()> {
        let reviewer = ctx.accounts.reviewer.key();
        let (buyer, id, bump, buyer_price, reward) = {
            let r = &ctx.accounts.request;
            require!(reviewer == r.buyer || reviewer == ctx.accounts.config.admin, ExError::Unauthorized);
            require!(r.open, ExError::Closed);
            require!(r.approved < r.max_items, ExError::Full);
            (r.buyer, r.id, r.bump, r.buyer_price, r.reward)
        };
        require!(ctx.accounts.submission.status == SUB_PENDING, ExError::NotPending);

        let id_bytes = id.to_le_bytes();
        let seeds: &[&[u8]] = &[b"request", buyer.as_ref(), &id_bytes, &[bump]];
        let signer = &[seeds];

        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.vault.to_account_info(),
                    to: ctx.accounts.contributor_ata.to_account_info(),
                    authority: ctx.accounts.request.to_account_info(),
                },
                signer,
            ),
            reward,
        )?;
        let margin = buyer_price - reward;
        if margin > 0 {
            token::transfer(
                CpiContext::new_with_signer(
                    ctx.accounts.token_program.to_account_info(),
                    Transfer {
                        from: ctx.accounts.vault.to_account_info(),
                        to: ctx.accounts.treasury_ata.to_account_info(),
                        authority: ctx.accounts.request.to_account_info(),
                    },
                    signer,
                ),
                margin,
            )?;
        }

        ctx.accounts.submission.status = SUB_APPROVED;
        let r = &mut ctx.accounts.request;
        r.approved += 1;
        emit!(Approved {
            request: r.key(),
            submission: ctx.accounts.submission.key(),
            contributor: ctx.accounts.submission.contributor,
            reward,
            margin,
        });
        Ok(())
    }

    pub fn reject_submission(ctx: Context<Reject>) -> Result<()> {
        let reviewer = ctx.accounts.reviewer.key();
        require!(
            reviewer == ctx.accounts.request.buyer || reviewer == ctx.accounts.config.admin,
            ExError::Unauthorized
        );
        let s = &mut ctx.accounts.submission;
        require!(s.status == SUB_PENDING, ExError::NotPending);
        s.status = SUB_REJECTED;
        Ok(())
    }

    /// Buyer closes the request and gets the unspent escrow back.
    pub fn close_request(ctx: Context<CloseRequest>) -> Result<()> {
        let (buyer, id, bump) = {
            let r = &ctx.accounts.request;
            (r.buyer, r.id, r.bump)
        };
        let amount = ctx.accounts.vault.amount;
        if amount > 0 {
            let id_bytes = id.to_le_bytes();
            let seeds: &[&[u8]] = &[b"request", buyer.as_ref(), &id_bytes, &[bump]];
            token::transfer(
                CpiContext::new_with_signer(
                    ctx.accounts.token_program.to_account_info(),
                    Transfer {
                        from: ctx.accounts.vault.to_account_info(),
                        to: ctx.accounts.buyer_ata.to_account_info(),
                        authority: ctx.accounts.request.to_account_info(),
                    },
                    &[seeds],
                ),
                amount,
            )?;
        }
        ctx.accounts.request.open = false;
        Ok(())
    }

    // ─────────────────── track 2: experiences (any experience) ───────────────────

    pub fn create_experience(
        ctx: Context<CreateExperience>,
        id: u64,
        content_hash: [u8; 32],
        uri: String,
        sale_price: u64,
        license_prices: [u64; TIERS],
        royalty_bps: u16,
        allowed_uses: u8,
    ) -> Result<()> {
        require!(uri.len() <= MAX_URI, ExError::UriTooLong);
        require!(royalty_bps <= ctx.accounts.config.max_royalty_bps, ExError::RoyaltyTooHigh);
        let registrar = ctx.accounts.registrar.key();
        require!(
            registrar == ctx.accounts.creator.key() || registrar == ctx.accounts.config.admin,
            ExError::Unauthorized
        );
        let mint = &ctx.accounts.mint;
        require!(
            mint.key() == NATIVE_SOL
                || (*mint.owner == anchor_spl::token::ID && mint.data_len() == 82),
            ExError::BadMint
        );
        let e = &mut ctx.accounts.experience;
        e.creator = ctx.accounts.creator.key();
        e.owner = ctx.accounts.creator.key();
        e.mint = ctx.accounts.mint.key();
        e.id = id;
        e.content_hash = content_hash;
        e.sale_price = sale_price;
        e.license_prices = license_prices;
        e.royalty_bps = royalty_bps;
        e.allowed_uses = allowed_uses;
        e.consent_revoked = false;
        e.sales = 0;
        e.licenses = 0;
        e.volume = 0;
        e.created_at = Clock::get()?.unix_timestamp;
        e.uri = uri;
        e.bump = ctx.bumps.experience;
        emit!(ExperienceCreated { experience: e.key(), creator: e.creator });
        Ok(())
    }

    /// Approve-and-pay in one step for off-chain submissions: records the submission
    /// (keyed by content hash, so the same file can never be paid twice for this
    /// request), pays `reward` to the contributor and the spread to the treasury.
    pub fn approve_direct(ctx: Context<ApproveDirect>, content_hash: [u8; 32], uri: String) -> Result<()> {
        require!(uri.len() <= MAX_URI, ExError::UriTooLong);
        let reviewer = ctx.accounts.reviewer.key();
        let (buyer, id, bump, buyer_price, reward) = {
            let r = &ctx.accounts.request;
            require!(reviewer == r.buyer || reviewer == ctx.accounts.config.admin, ExError::Unauthorized);
            require!(r.open, ExError::Closed);
            require!(r.approved < r.max_items, ExError::Full);
            (r.buyer, r.id, r.bump, r.buyer_price, r.reward)
        };
        let id_bytes = id.to_le_bytes();
        let seeds: &[&[u8]] = &[b"request", buyer.as_ref(), &id_bytes, &[bump]];
        let signer = &[seeds];
        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.vault.to_account_info(),
                    to: ctx.accounts.contributor_ata.to_account_info(),
                    authority: ctx.accounts.request.to_account_info(),
                },
                signer,
            ),
            reward,
        )?;
        let margin = buyer_price - reward;
        if margin > 0 {
            token::transfer(
                CpiContext::new_with_signer(
                    ctx.accounts.token_program.to_account_info(),
                    Transfer {
                        from: ctx.accounts.vault.to_account_info(),
                        to: ctx.accounts.treasury_ata.to_account_info(),
                        authority: ctx.accounts.request.to_account_info(),
                    },
                    signer,
                ),
                margin,
            )?;
        }
        let s = &mut ctx.accounts.submission;
        s.request = ctx.accounts.request.key();
        s.contributor = ctx.accounts.contributor.key();
        s.content_hash = content_hash;
        s.status = SUB_APPROVED;
        s.created_at = Clock::get()?.unix_timestamp;
        s.uri = uri;
        s.bump = ctx.bumps.submission;
        let r = &mut ctx.accounts.request;
        r.submitted = r.submitted.saturating_add(1);
        r.approved += 1;
        emit!(Approved { request: r.key(), submission: s.key(), contributor: s.contributor, reward, margin });
        Ok(())
    }

    /// Owner gives the ownership record to another wallet (no payment). A transfer
    /// away from the creator's hands is a resale and needs the creator's resale consent.
    pub fn transfer_ownership(ctx: Context<OwnerOnly>, to: Pubkey) -> Result<()> {
        let e = &mut ctx.accounts.experience;
        require!(!e.consent_revoked, ExError::ConsentRevoked);
        require!(to != e.owner, ExError::AlreadyOwner);
        if e.owner != e.creator {
            require!(e.allowed_uses & USE_RESALE != 0, ExError::UseNotAllowed);
        }
        let from = e.owner;
        e.owner = to;
        e.sale_price = 0;
        emit!(OwnershipTransferred { experience: e.key(), from, to, price: 0, fee: 0, royalty: 0 });
        Ok(())
    }

    /// Owner sets the commercial terms (list / delist / reprice).
    pub fn set_terms(ctx: Context<OwnerOnly>, sale_price: u64, license_prices: [u64; TIERS]) -> Result<()> {
        let e = &mut ctx.accounts.experience;
        e.sale_price = sale_price;
        e.license_prices = license_prices;
        Ok(())
    }

    /// Sovereignty: only the creator controls consent. Creator may narrow allowed uses
    /// (never widen beyond what they set — they can, they're the creator) or revoke.
    pub fn set_consent(ctx: Context<CreatorOnly>, allowed_uses: u8, revoked: bool) -> Result<()> {
        let e = &mut ctx.accounts.experience;
        e.allowed_uses = allowed_uses;
        e.consent_revoked = revoked;
        emit!(ConsentChanged { experience: e.key(), allowed_uses, revoked });
        Ok(())
    }

    /// Buy ownership. Payment: platform fee → treasury, creator royalty (on resale) →
    /// creator, remainder → seller. Creator attribution is permanent.
    pub fn buy_experience(ctx: Context<BuyExperience>, max_price: u64) -> Result<()> {
        let e = &ctx.accounts.experience;
        require!(!e.consent_revoked, ExError::ConsentRevoked);
        require!(e.sale_price > 0, ExError::NotForSale);
        require!(e.sale_price <= max_price, ExError::PriceChanged);
        require!(ctx.accounts.buyer.key() != e.owner, ExError::AlreadyOwner);
        // A resale (seller is not the creator) requires the creator to allow resale.
        if e.owner != e.creator {
            require!(e.allowed_uses & USE_RESALE != 0, ExError::UseNotAllowed);
        }
        let price = e.sale_price;
        let seller = e.owner;
        let creator = e.creator;
        let royalty_bps = if seller != creator { e.royalty_bps } else { 0 };

        let (fee, royalty, net) = split(price, ctx.accounts.config.fee_bps, royalty_bps)?;
        require_keys_eq!(ctx.accounts.seller_ata.owner, seller, ExError::WrongRecipient);
        require_keys_eq!(ctx.accounts.creator_ata.owner, creator, ExError::WrongRecipient);

        pay(&ctx.accounts.token_program, &ctx.accounts.buyer_ata, &ctx.accounts.treasury_ata, &ctx.accounts.buyer, fee)?;
        pay(&ctx.accounts.token_program, &ctx.accounts.buyer_ata, &ctx.accounts.creator_ata, &ctx.accounts.buyer, royalty)?;
        pay(&ctx.accounts.token_program, &ctx.accounts.buyer_ata, &ctx.accounts.seller_ata, &ctx.accounts.buyer, net)?;

        let e = &mut ctx.accounts.experience;
        e.owner = ctx.accounts.buyer.key();
        e.sale_price = 0; // new owner must re-list
        e.sales += 1;
        e.volume = e.volume.saturating_add(price);
        emit!(OwnershipTransferred { experience: e.key(), from: seller, to: e.owner, price, fee, royalty });
        Ok(())
    }

    /// Buy a usage license for a tier. Revenue goes to the current owner, minus the
    /// platform fee and (if owner != creator) the creator royalty.
    pub fn buy_license(ctx: Context<BuyLicense>, tier: u8, max_price: u64) -> Result<()> {
        let e = &ctx.accounts.experience;
        require!((tier as usize) < TIERS, ExError::BadTier);
        require!(!e.consent_revoked, ExError::ConsentRevoked);
        let need = [USE_RESEARCH, USE_COMMERCIAL, USE_EVAL][tier as usize];
        require!(e.allowed_uses & need != 0, ExError::UseNotAllowed);
        let price = e.license_prices[tier as usize];
        require!(price > 0, ExError::NotForSale);
        require!(price <= max_price, ExError::PriceChanged);
        let owner = e.owner;
        let creator = e.creator;
        let royalty_bps = if owner != creator { e.royalty_bps } else { 0 };

        let (fee, royalty, net) = split(price, ctx.accounts.config.fee_bps, royalty_bps)?;
        require_keys_eq!(ctx.accounts.owner_ata.owner, owner, ExError::WrongRecipient);
        require_keys_eq!(ctx.accounts.creator_ata.owner, creator, ExError::WrongRecipient);

        pay(&ctx.accounts.token_program, &ctx.accounts.buyer_ata, &ctx.accounts.treasury_ata, &ctx.accounts.buyer, fee)?;
        pay(&ctx.accounts.token_program, &ctx.accounts.buyer_ata, &ctx.accounts.creator_ata, &ctx.accounts.buyer, royalty)?;
        pay(&ctx.accounts.token_program, &ctx.accounts.buyer_ata, &ctx.accounts.owner_ata, &ctx.accounts.buyer, net)?;

        let l = &mut ctx.accounts.license;
        l.experience = e.key();
        l.buyer = ctx.accounts.buyer.key();
        l.tier = tier;
        l.price = price;
        l.paid_at = Clock::get()?.unix_timestamp;
        l.bump = ctx.bumps.license;

        let e = &mut ctx.accounts.experience;
        e.licenses += 1;
        e.volume = e.volume.saturating_add(price);
        emit!(LicensePurchased { experience: e.key(), buyer: l.buyer, tier, price, fee, royalty });
        Ok(())
    }

    // ─────────────────── native SOL variants ───────────────────
    // Same rules as the SPL versions; the escrow vault is the request PDA's own lamports.

    pub fn create_request_sol(
        ctx: Context<CreateRequestSol>,
        id: u64,
        buyer_price: u64,
        reward: u64,
        max_items: u32,
        uri: String,
    ) -> Result<()> {
        require!(uri.len() <= MAX_URI, ExError::UriTooLong);
        require!(reward > 0 && max_items > 0, ExError::BadAmount);
        let floor = (reward as u128)
            .checked_mul(BPS as u128 + ctx.accounts.config.min_margin_bps as u128)
            .ok_or(ExError::Overflow)?
            / BPS as u128;
        require!(buyer_price as u128 >= floor, ExError::MarginTooLow);
        let total = buyer_price.checked_mul(max_items as u64).ok_or(ExError::Overflow)?;

        let r = &mut ctx.accounts.request;
        r.buyer = ctx.accounts.buyer.key();
        r.mint = NATIVE_SOL;
        r.id = id;
        r.buyer_price = buyer_price;
        r.reward = reward;
        r.max_items = max_items;
        r.submitted = 0;
        r.approved = 0;
        r.open = true;
        r.created_at = Clock::get()?.unix_timestamp;
        r.uri = uri;
        r.bump = ctx.bumps.request;

        sol_transfer(&ctx.accounts.system_program, &ctx.accounts.buyer.to_account_info(), &ctx.accounts.request.to_account_info(), total)?;
        let r = &ctx.accounts.request;
        emit!(RequestCreated { request: r.key(), buyer: r.buyer, buyer_price, reward, max_items });
        Ok(())
    }

    pub fn approve_direct_sol(ctx: Context<ApproveDirectSol>, content_hash: [u8; 32], uri: String) -> Result<()> {
        require!(uri.len() <= MAX_URI, ExError::UriTooLong);
        let reviewer = ctx.accounts.reviewer.key();
        let (buyer_price, reward) = {
            let r = &ctx.accounts.request;
            require!(r.mint == NATIVE_SOL, ExError::BadMint);
            require!(reviewer == r.buyer || reviewer == ctx.accounts.config.admin, ExError::Unauthorized);
            require!(r.open, ExError::Closed);
            require!(r.approved < r.max_items, ExError::Full);
            (r.buyer_price, r.reward)
        };
        require_keys_eq!(ctx.accounts.treasury.key(), ctx.accounts.config.treasury, ExError::WrongRecipient);
        let margin = buyer_price - reward;
        let request_info = ctx.accounts.request.to_account_info();
        move_lamports(&request_info, &ctx.accounts.contributor.to_account_info(), reward)?;
        move_lamports(&request_info, &ctx.accounts.treasury.to_account_info(), margin)?;

        let s = &mut ctx.accounts.submission;
        s.request = ctx.accounts.request.key();
        s.contributor = ctx.accounts.contributor.key();
        s.content_hash = content_hash;
        s.status = SUB_APPROVED;
        s.created_at = Clock::get()?.unix_timestamp;
        s.uri = uri;
        s.bump = ctx.bumps.submission;
        let r = &mut ctx.accounts.request;
        r.submitted = r.submitted.saturating_add(1);
        r.approved += 1;
        emit!(Approved { request: r.key(), submission: s.key(), contributor: s.contributor, reward, margin });
        Ok(())
    }

    pub fn close_request_sol(ctx: Context<CloseRequestSol>) -> Result<()> {
        require!(ctx.accounts.request.mint == NATIVE_SOL, ExError::BadMint);
        let info = ctx.accounts.request.to_account_info();
        let keep = Rent::get()?.minimum_balance(info.data_len());
        let amount = info.lamports().saturating_sub(keep);
        move_lamports(&info, &ctx.accounts.buyer.to_account_info(), amount)?;
        ctx.accounts.request.open = false;
        Ok(())
    }

    pub fn buy_experience_sol(ctx: Context<BuyExperienceSol>, max_price: u64) -> Result<()> {
        let e = &ctx.accounts.experience;
        require!(e.mint == NATIVE_SOL, ExError::BadMint);
        require!(!e.consent_revoked, ExError::ConsentRevoked);
        require!(e.sale_price > 0, ExError::NotForSale);
        require!(e.sale_price <= max_price, ExError::PriceChanged);
        require!(ctx.accounts.buyer.key() != e.owner, ExError::AlreadyOwner);
        if e.owner != e.creator {
            require!(e.allowed_uses & USE_RESALE != 0, ExError::UseNotAllowed);
        }
        let (price, seller, creator) = (e.sale_price, e.owner, e.creator);
        let royalty_bps = if seller != creator { e.royalty_bps } else { 0 };
        let (fee, royalty, net) = split(price, ctx.accounts.config.fee_bps, royalty_bps)?;
        require_keys_eq!(ctx.accounts.seller.key(), seller, ExError::WrongRecipient);
        require_keys_eq!(ctx.accounts.creator.key(), creator, ExError::WrongRecipient);
        require_keys_eq!(ctx.accounts.treasury.key(), ctx.accounts.config.treasury, ExError::WrongRecipient);

        let buyer = ctx.accounts.buyer.to_account_info();
        sol_transfer(&ctx.accounts.system_program, &buyer, &ctx.accounts.treasury.to_account_info(), fee)?;
        sol_transfer(&ctx.accounts.system_program, &buyer, &ctx.accounts.creator.to_account_info(), royalty)?;
        sol_transfer(&ctx.accounts.system_program, &buyer, &ctx.accounts.seller.to_account_info(), net)?;

        let e = &mut ctx.accounts.experience;
        e.owner = ctx.accounts.buyer.key();
        e.sale_price = 0;
        e.sales += 1;
        e.volume = e.volume.saturating_add(price);
        emit!(OwnershipTransferred { experience: e.key(), from: seller, to: e.owner, price, fee, royalty });
        Ok(())
    }

    pub fn buy_license_sol(ctx: Context<BuyLicenseSol>, tier: u8, max_price: u64) -> Result<()> {
        let e = &ctx.accounts.experience;
        require!(e.mint == NATIVE_SOL, ExError::BadMint);
        require!((tier as usize) < TIERS, ExError::BadTier);
        require!(!e.consent_revoked, ExError::ConsentRevoked);
        let need = [USE_RESEARCH, USE_COMMERCIAL, USE_EVAL][tier as usize];
        require!(e.allowed_uses & need != 0, ExError::UseNotAllowed);
        let price = e.license_prices[tier as usize];
        require!(price > 0, ExError::NotForSale);
        require!(price <= max_price, ExError::PriceChanged);
        let (owner, creator) = (e.owner, e.creator);
        let royalty_bps = if owner != creator { e.royalty_bps } else { 0 };
        let (fee, royalty, net) = split(price, ctx.accounts.config.fee_bps, royalty_bps)?;
        require_keys_eq!(ctx.accounts.owner.key(), owner, ExError::WrongRecipient);
        require_keys_eq!(ctx.accounts.creator.key(), creator, ExError::WrongRecipient);
        require_keys_eq!(ctx.accounts.treasury.key(), ctx.accounts.config.treasury, ExError::WrongRecipient);

        let buyer = ctx.accounts.buyer.to_account_info();
        sol_transfer(&ctx.accounts.system_program, &buyer, &ctx.accounts.treasury.to_account_info(), fee)?;
        sol_transfer(&ctx.accounts.system_program, &buyer, &ctx.accounts.creator.to_account_info(), royalty)?;
        sol_transfer(&ctx.accounts.system_program, &buyer, &ctx.accounts.owner.to_account_info(), net)?;

        let l = &mut ctx.accounts.license;
        l.experience = e.key();
        l.buyer = ctx.accounts.buyer.key();
        l.tier = tier;
        l.price = price;
        l.paid_at = Clock::get()?.unix_timestamp;
        l.bump = ctx.bumps.license;
        let e = &mut ctx.accounts.experience;
        e.licenses += 1;
        e.volume = e.volume.saturating_add(price);
        emit!(LicensePurchased { experience: e.key(), buyer: l.buyer, tier, price, fee, royalty });
        Ok(())
    }
}

// ───────────────────────── helpers ─────────────────────────

fn split(price: u64, fee_bps: u16, royalty_bps: u16) -> Result<(u64, u64, u64)> {
    let fee = (price as u128 * fee_bps as u128 / BPS as u128) as u64;
    let royalty = (price as u128 * royalty_bps as u128 / BPS as u128) as u64;
    let net = price.checked_sub(fee).and_then(|v| v.checked_sub(royalty)).ok_or(ExError::Overflow)?;
    Ok((fee, royalty, net))
}

fn pay<'info>(
    token_program: &Program<'info, Token>,
    from: &Account<'info, TokenAccount>,
    to: &Account<'info, TokenAccount>,
    authority: &Signer<'info>,
    amount: u64,
) -> Result<()> {
    if amount == 0 {
        return Ok(());
    }
    token::transfer(
        CpiContext::new(
            token_program.to_account_info(),
            Transfer {
                from: from.to_account_info(),
                to: to.to_account_info(),
                authority: authority.to_account_info(),
            },
        ),
        amount,
    )
}

fn sol_transfer<'info>(system_program: &Program<'info, System>, from: &AccountInfo<'info>, to: &AccountInfo<'info>, amount: u64) -> Result<()> {
    if amount == 0 {
        return Ok(());
    }
    anchor_lang::system_program::transfer(
        CpiContext::new(system_program.to_account_info(), anchor_lang::system_program::Transfer { from: from.clone(), to: to.clone() }),
        amount,
    )
}

/// Debit a program-owned account (the request PDA) directly; it must stay rent-exempt.
fn move_lamports<'info>(from: &AccountInfo<'info>, to: &AccountInfo<'info>, amount: u64) -> Result<()> {
    if amount == 0 {
        return Ok(());
    }
    let keep = Rent::get()?.minimum_balance(from.data_len());
    require!(from.lamports().checked_sub(amount).ok_or(ExError::Overflow)? >= keep, ExError::Overflow);
    **from.try_borrow_mut_lamports()? -= amount;
    **to.try_borrow_mut_lamports()? = to.lamports().checked_add(amount).ok_or(ExError::Overflow)?;
    Ok(())
}

// ───────────────────────── accounts ─────────────────────────

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    pub treasury: Pubkey,
    pub fee_bps: u16,
    pub min_margin_bps: u16,
    pub max_royalty_bps: u16,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Request {
    pub buyer: Pubkey,
    pub mint: Pubkey,
    pub id: u64,
    pub buyer_price: u64,
    pub reward: u64,
    pub max_items: u32,
    pub submitted: u32,
    pub approved: u32,
    pub open: bool,
    pub created_at: i64,
    #[max_len(200)]
    pub uri: String,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Submission {
    pub request: Pubkey,
    pub contributor: Pubkey,
    pub content_hash: [u8; 32],
    pub status: u8,
    pub created_at: i64,
    #[max_len(200)]
    pub uri: String,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Experience {
    pub creator: Pubkey,
    pub owner: Pubkey,
    pub mint: Pubkey,
    pub id: u64,
    pub content_hash: [u8; 32],
    pub sale_price: u64,
    pub license_prices: [u64; TIERS],
    pub royalty_bps: u16,
    pub allowed_uses: u8,
    pub consent_revoked: bool,
    pub sales: u32,
    pub licenses: u32,
    pub volume: u64,
    pub created_at: i64,
    #[max_len(200)]
    pub uri: String,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct License {
    pub experience: Pubkey,
    pub buyer: Pubkey,
    pub tier: u8,
    pub price: u64,
    pub paid_at: i64,
    pub bump: u8,
}

// ───────────────────────── contexts ─────────────────────────

#[derive(Accounts)]
pub struct InitConfig<'info> {
    /// Only the program's upgrade authority may create the config (prevents a front-run init on deploy).
    #[account(mut)]
    pub authority: Signer<'info>,
    /// CHECK: hot registrar/approver key used by the backend; only its key is stored.
    pub admin: UncheckedAccount<'info>,
    /// CHECK: wallet that receives platform revenue; only its key is stored.
    pub treasury: UncheckedAccount<'info>,
    #[account(init, payer = authority, space = 8 + Config::INIT_SPACE, seeds = [b"config"], bump)]
    pub config: Account<'info, Config>,
    #[account(constraint = program.programdata_address()? == Some(program_data.key()) @ ExError::Unauthorized)]
    pub program: Program<'info, Experloom>,
    #[account(constraint = program_data.upgrade_authority_address == Some(authority.key()) @ ExError::Unauthorized)]
    pub program_data: Account<'info, ProgramData>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdateConfig<'info> {
    /// Fee, treasury and admin changes require the upgrade authority (cold key / multisig), not the hot admin.
    pub authority: Signer<'info>,
    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(constraint = program.programdata_address()? == Some(program_data.key()) @ ExError::Unauthorized)]
    pub program: Program<'info, Experloom>,
    #[account(constraint = program_data.upgrade_authority_address == Some(authority.key()) @ ExError::Unauthorized)]
    pub program_data: Account<'info, ProgramData>,
}

#[derive(Accounts)]
#[instruction(id: u64)]
pub struct CreateRequest<'info> {
    /// Fee/rent sponsor (the platform server, or the buyer themself).
    #[account(mut)]
    pub payer: Signer<'info>,
    pub buyer: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    pub mint: Account<'info, Mint>,
    #[account(
        init, payer = payer, space = 8 + Request::INIT_SPACE,
        seeds = [b"request", buyer.key().as_ref(), &id.to_le_bytes()], bump
    )]
    pub request: Account<'info, Request>,
    #[account(init, payer = payer, associated_token::mint = mint, associated_token::authority = request)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut, token::mint = mint, token::authority = buyer)]
    pub buyer_ata: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(content_hash: [u8; 32])]
pub struct Submit<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub contributor: Signer<'info>,
    #[account(mut)]
    pub request: Account<'info, Request>,
    #[account(
        init, payer = payer, space = 8 + Submission::INIT_SPACE,
        seeds = [b"sub", request.key().as_ref(), content_hash.as_ref()], bump
    )]
    pub submission: Account<'info, Submission>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct WithdrawSubmission<'info> {
    pub contributor: Signer<'info>,
    #[account(mut, has_one = contributor)]
    pub submission: Account<'info, Submission>,
}

#[derive(Accounts)]
pub struct Review<'info> {
    pub reviewer: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub request: Account<'info, Request>,
    #[account(mut, has_one = request)]
    pub submission: Account<'info, Submission>,
    #[account(mut, token::mint = request.mint, token::authority = request)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut, token::mint = request.mint, token::authority = submission.contributor)]
    pub contributor_ata: Account<'info, TokenAccount>,
    #[account(mut, token::mint = request.mint, token::authority = config.treasury)]
    pub treasury_ata: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
#[instruction(content_hash: [u8; 32])]
pub struct ApproveDirect<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub reviewer: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub request: Account<'info, Request>,
    /// CHECK: contributor wallet; receives the reward through its token account.
    pub contributor: UncheckedAccount<'info>,
    #[account(
        init, payer = payer, space = 8 + Submission::INIT_SPACE,
        seeds = [b"sub", request.key().as_ref(), content_hash.as_ref()], bump
    )]
    pub submission: Account<'info, Submission>,
    #[account(mut, token::mint = request.mint, token::authority = request)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut, token::mint = request.mint, token::authority = contributor)]
    pub contributor_ata: Account<'info, TokenAccount>,
    #[account(mut, token::mint = request.mint, token::authority = config.treasury)]
    pub treasury_ata: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Reject<'info> {
    pub reviewer: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    pub request: Account<'info, Request>,
    #[account(mut, has_one = request)]
    pub submission: Account<'info, Submission>,
}

#[derive(Accounts)]
pub struct CloseRequest<'info> {
    pub buyer: Signer<'info>,
    #[account(mut, has_one = buyer)]
    pub request: Account<'info, Request>,
    #[account(mut, token::mint = request.mint, token::authority = request)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut, token::mint = request.mint, token::authority = buyer)]
    pub buyer_ata: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
#[instruction(id: u64)]
pub struct CreateExperience<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    /// The creator themself, or the platform admin registering on the creator's behalf.
    pub registrar: Signer<'info>,
    /// CHECK: the human source; only its key is recorded. Consent changes require its signature.
    pub creator: UncheckedAccount<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    /// CHECK: an SPL mint, or the system program id for native SOL pricing (validated in the handler).
    pub mint: UncheckedAccount<'info>,
    #[account(
        init, payer = payer, space = 8 + Experience::INIT_SPACE,
        seeds = [b"experience", creator.key().as_ref(), &id.to_le_bytes()], bump
    )]
    pub experience: Account<'info, Experience>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct OwnerOnly<'info> {
    pub owner: Signer<'info>,
    #[account(mut, has_one = owner)]
    pub experience: Account<'info, Experience>,
}

#[derive(Accounts)]
pub struct CreatorOnly<'info> {
    pub creator: Signer<'info>,
    #[account(mut, has_one = creator)]
    pub experience: Account<'info, Experience>,
}

#[derive(Accounts)]
pub struct BuyExperience<'info> {
    pub buyer: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub experience: Account<'info, Experience>,
    #[account(mut, token::mint = experience.mint, token::authority = buyer)]
    pub buyer_ata: Account<'info, TokenAccount>,
    #[account(mut, token::mint = experience.mint)]
    pub seller_ata: Account<'info, TokenAccount>,
    #[account(mut, token::mint = experience.mint)]
    pub creator_ata: Account<'info, TokenAccount>,
    #[account(mut, token::mint = experience.mint, token::authority = config.treasury)]
    pub treasury_ata: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
#[instruction(tier: u8)]
pub struct BuyLicense<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub buyer: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub experience: Account<'info, Experience>,
    #[account(
        init, payer = payer, space = 8 + License::INIT_SPACE,
        seeds = [b"license", experience.key().as_ref(), buyer.key().as_ref(), &[tier]], bump
    )]
    pub license: Account<'info, License>,
    #[account(mut, token::mint = experience.mint, token::authority = buyer)]
    pub buyer_ata: Account<'info, TokenAccount>,
    #[account(mut, token::mint = experience.mint)]
    pub owner_ata: Account<'info, TokenAccount>,
    #[account(mut, token::mint = experience.mint)]
    pub creator_ata: Account<'info, TokenAccount>,
    #[account(mut, token::mint = experience.mint, token::authority = config.treasury)]
    pub treasury_ata: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(id: u64)]
pub struct CreateRequestSol<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    /// Pays the SOL budget from their own balance.
    #[account(mut)]
    pub buyer: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        init, payer = payer, space = 8 + Request::INIT_SPACE,
        seeds = [b"request", buyer.key().as_ref(), &id.to_le_bytes()], bump
    )]
    pub request: Account<'info, Request>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(content_hash: [u8; 32])]
pub struct ApproveDirectSol<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub reviewer: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub request: Account<'info, Request>,
    /// CHECK: contributor wallet; receives the reward in SOL.
    #[account(mut)]
    pub contributor: UncheckedAccount<'info>,
    /// CHECK: must equal config.treasury (checked in the handler).
    #[account(mut)]
    pub treasury: UncheckedAccount<'info>,
    #[account(
        init, payer = payer, space = 8 + Submission::INIT_SPACE,
        seeds = [b"sub", request.key().as_ref(), content_hash.as_ref()], bump
    )]
    pub submission: Account<'info, Submission>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct CloseRequestSol<'info> {
    #[account(mut)]
    pub buyer: Signer<'info>,
    #[account(mut, has_one = buyer)]
    pub request: Account<'info, Request>,
}

#[derive(Accounts)]
pub struct BuyExperienceSol<'info> {
    #[account(mut)]
    pub buyer: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub experience: Account<'info, Experience>,
    /// CHECK: must equal experience.owner (checked in the handler).
    #[account(mut)]
    pub seller: UncheckedAccount<'info>,
    /// CHECK: must equal experience.creator (checked in the handler).
    #[account(mut)]
    pub creator: UncheckedAccount<'info>,
    /// CHECK: must equal config.treasury (checked in the handler).
    #[account(mut)]
    pub treasury: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(tier: u8)]
pub struct BuyLicenseSol<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut)]
    pub buyer: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub experience: Account<'info, Experience>,
    #[account(
        init, payer = payer, space = 8 + License::INIT_SPACE,
        seeds = [b"license", experience.key().as_ref(), buyer.key().as_ref(), &[tier]], bump
    )]
    pub license: Account<'info, License>,
    /// CHECK: must equal experience.owner (checked in the handler).
    #[account(mut)]
    pub owner: UncheckedAccount<'info>,
    /// CHECK: must equal experience.creator (checked in the handler).
    #[account(mut)]
    pub creator: UncheckedAccount<'info>,
    /// CHECK: must equal config.treasury (checked in the handler).
    #[account(mut)]
    pub treasury: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

// ───────────────────────── events / errors ─────────────────────────

#[event]
pub struct RequestCreated { pub request: Pubkey, pub buyer: Pubkey, pub buyer_price: u64, pub reward: u64, pub max_items: u32 }
#[event]
pub struct Submitted { pub request: Pubkey, pub submission: Pubkey, pub contributor: Pubkey }
#[event]
pub struct Approved { pub request: Pubkey, pub submission: Pubkey, pub contributor: Pubkey, pub reward: u64, pub margin: u64 }
#[event]
pub struct ExperienceCreated { pub experience: Pubkey, pub creator: Pubkey }
#[event]
pub struct ConsentChanged { pub experience: Pubkey, pub allowed_uses: u8, pub revoked: bool }
#[event]
pub struct OwnershipTransferred { pub experience: Pubkey, pub from: Pubkey, pub to: Pubkey, pub price: u64, pub fee: u64, pub royalty: u64 }
#[event]
pub struct LicensePurchased { pub experience: Pubkey, pub buyer: Pubkey, pub tier: u8, pub price: u64, pub fee: u64, pub royalty: u64 }

#[error_code]
pub enum ExError {
    #[msg("Fee too high")] FeeTooHigh,
    #[msg("URI too long")] UriTooLong,
    #[msg("Invalid amount")] BadAmount,
    #[msg("Arithmetic overflow")] Overflow,
    #[msg("Buyer price must exceed contributor reward by the minimum margin")] MarginTooLow,
    #[msg("Request closed")] Closed,
    #[msg("Request is full")] Full,
    #[msg("Submission is not pending")] NotPending,
    #[msg("Unauthorized")] Unauthorized,
    #[msg("Royalty above platform maximum")] RoyaltyTooHigh,
    #[msg("Creator revoked consent")] ConsentRevoked,
    #[msg("Not for sale")] NotForSale,
    #[msg("Price changed")] PriceChanged,
    #[msg("Already the owner")] AlreadyOwner,
    #[msg("Use not allowed by creator")] UseNotAllowed,
    #[msg("Invalid license tier")] BadTier,
    #[msg("Payment recipient mismatch")] WrongRecipient,
    #[msg("Wrong currency for this instruction")] BadMint,
}
