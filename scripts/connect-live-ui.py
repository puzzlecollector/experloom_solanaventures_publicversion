from pathlib import Path

root = Path(__file__).resolve().parents[1]

def edit(name, replacements):
    path = root / name
    text = path.read_text(encoding='utf-8')
    for old, new in replacements:
        if old not in text:
            raise RuntimeError(f'Missing anchor in {name}: {old[:90]}')
        text = text.replace(old, new)
    path.write_text(text, encoding='utf-8')

edit('src/pages/Contribute.jsx', [
    ('const { state, dispatch, notify, requests } = useStore()', 'const { state, dispatch, notify, requests, publishExperience } = useStore()'),
    ("      item.contentReference = (await contentReference(item)).cid\n      submitted.current = true\n      dispatch({ type: 'PUBLISH', payload: item })", "      const publishedItem = await publishExperience(item)\n      submitted.current = true"),
    ('setPublished(item)', 'setPublished(publishedItem)'),
    ('Your experience is published in this local marketplace', 'Your experience is published in the shared devnet marketplace.'),
    ('No files were sent to a server. No token was minted or real license sold.', 'Your source package is encrypted and pinned to IPFS. Buyers can pay test LIVD to obtain the offered rights.'),
    ('I have reviewed this contribution and its license scopes. I understand this publishes only in my local preview.', 'I have reviewed this contribution and its license scopes. I authorize publishing this listing and uploading its encrypted source files.'),
    ('Confirm that you are ready to publish this local contribution.', 'Confirm that you are ready to publish this shared contribution.'),
    ('Your local workspace', 'Shared devnet marketplace'),
    ('Local contribution manifest', 'Encrypted experience package'),
])
edit('src/marketplace/TaskDetail.jsx', [
    ("onClick={() => {\n                  if (taskAction('TASK_JOIN', { requestId: task.id, accepted }))", "onClick={async () => {\n                  if (await taskAction('TASK_JOIN', { requestId: task.id, accepted }))"),
    ('You joined the demo task. Add your contribution next.', 'You joined the task. Add your contribution next.'),
    ('const submit = (event) => {', 'const submit = async (event) => {'),
    ("    if (taskAction('TASK_SUBMIT', { requestId: task.id, note, files, accepted, sample })) {\n      temporary.current.clear()\n      notify('Submission saved for company review. No real data was sent.')\n    }", "    pending.current = true\n    setBusy(true)\n    try {\n      if (await taskAction('TASK_SUBMIT', { requestId: task.id, note, files, accepted, sample })) {\n        temporary.current.clear()\n        notify('Submission saved in the shared workspace for company review.')\n      }\n    } finally {\n      pending.current = false\n      if (alive.current) setBusy(false)\n    }"),
    ('This file is not available in this browser. Upload it again.', 'The file could not be downloaded. Check your access and try again.'),
    ('Could not save every file. Check browser storage and try again.', 'Could not upload every file to IPFS. Please try again.'),
    ("const application = state.applications.find((item) => item.requestId === taskId)", "const application = state.applications.find((item) => item.requestId === taskId && item.contributor === state.address)"),
    ("task.isOwn ? 'Community task · demo' : 'Example company task'", "task.synthetic ? 'Example company task' : 'Community task · devnet'"),
])
edit('src/marketplace/CreateTask.jsx', [
    ('const { state, taskAction, notify } = useStore()', 'const { state, taskAction, notify, busy } = useStore()'),
    ('const publish = (event) => {', 'const publish = async (event) => {'),
    ("    if (taskAction('TASK_CREATE', { task })) {\n      sent.current = true\n      notify('Task published. Its demo LIVD budget is reserved.')\n      onCreated(task.id)\n    }", "    sent.current = true\n    if (await taskAction('TASK_CREATE', { task })) {\n      notify('Task published. Its LIVD budget is funded on Solana devnet.')\n      onCreated(task.id)\n    } else {\n      sent.current = false\n    }"),
])
edit('src/marketplace/Company.jsx', [
    ("  const reviewId = params.get('review')", "  const reviewId = params.get('review')\n  const selectedReview = state.applications.find(item => item.id === reviewId || item.requestId === reviewId)"),
    ("  const pending = state.applications.filter((item) => taskStatus(item) === 'Submitted')", "  const companyApplications = state.applications.filter(item => own.some(task => task.id === item.requestId))\n  const pending = companyApplications.filter((item) => taskStatus(item) === 'Submitted')"),
    ("  const paid = Object.values(state.taskFunding).reduce((sum, item) => sum + item.paid, 0)", "  const paid = own.reduce((sum, item) => sum + fundingFor(state, item).paid, 0)"),
    ('const responses = state.applications.filter((item) =>', 'const responses = companyApplications.filter((item) =>'),
    ('<article key={application.requestId}>', '<article key={application.id || application.requestId}>'),
    ("onClick={() => update('review', task.id)}", "onClick={() => update('review', application.id)}"),
    ("(requests.some((item) => item.id === reviewId) &&\n        state.applications.some(\n          (item) =>\n            item.requestId === reviewId &&\n            ['Submitted', 'Changes requested', 'Rejected', 'Paid'].includes(taskStatus(item)),\n        ) ? (\n          <ReviewSubmission key={reviewId} taskId={reviewId} onClose={() => update('review', '')} />", "(selectedReview && requests.some(item => item.id === selectedReview.requestId && item.isOwn) ? (\n          <ReviewSubmission key={selectedReview.id} applicationId={selectedReview.id} taskId={selectedReview.requestId} onClose={() => update('review', '')} />"),
    ('function ReviewSubmission({ taskId, onClose })', 'function ReviewSubmission({ taskId, applicationId, onClose })'),
    ("const application = state.applications.find((item) => item.requestId === taskId)", "const application = state.applications.find((item) => item.id === applicationId)"),
    ("onSubmit={(event) => {\n            event.preventDefault()\n            if (taskAction('TASK_REVIEW', { requestId: task.id, decision, checked, feedback }))", "onSubmit={async (event) => {\n            event.preventDefault()\n            if (await taskAction('TASK_REVIEW', { requestId: task.id, applicationId: application.id, decision, checked, feedback }))"),
    ('Accepted. Demo LIVD moved from the reserved budget to contributor earnings.', 'Accepted. LIVD was paid to the contributor on Solana devnet.'),
    ('COMPANY DEMO ACCOUNT', 'CONNECTED COMPANY WALLET'),
])
edit('src/pages/ExperienceDetail.jsx', [
    ('const ownedByMe = currentOwner.toLowerCase() === PREVIEW_ACCOUNT.toLowerCase()', 'const ownedByMe = currentOwner === state.address'),
    ("item.isOwn && item.files?.length > 0", "(ownedByMe || state.rights.some(right => right.asset_id === item.id && right.scope !== 'ownership')) && item.files?.length > 0"),
    ('Your local source files', 'Your licensed source files'),
    ('Local registry + manifest CID · IPFS pinning follows in production', 'Encrypted IPFS files · rights registered after a verified devnet payment'),
    ('That local file is no longer available in this browser.', 'This file is unavailable to your account or IPFS is temporarily unavailable.'),
    ('It may have been removed from this local workspace.', 'It may have been removed from the shared marketplace.'),
    ('Local file size', 'Stored file size'),
    ('Example volume', 'Stored file size'),
    ('Local contributor', 'Contributor'),
    ('Example contributor', 'Contributor'),
    ('Your files stay in this browser.', 'Your source files are encrypted and pinned to IPFS.'),
    ('Example collection volumes do not represent downloadable datasets. Checkout unlocks the example package.', 'Checkout unlocks the listed files. Synthetic samples are labeled; they are not collected human datasets.'),
    ('Opening your local file…', 'Opening your licensed file…'),
    ('Download local file', 'Download file'),
    ('Each license covers a specific use by one named licensee. Source files are not placed on a public blockchain. The intended protocol records references, terms, and payment splits.', 'Each license covers a specific use by one named licensee. Files are encrypted on IPFS. A Solana payment memo commits to the terms, and the backend grants access after finality.'),
    ('A hash can identify a contribution and detect changes. Rights verification, consent, and enforcement still need a real review process and legal agreements. This local preview does not mint a token or verify identity.', 'A wallet signature proves control of an address, not copyright or a real-world identity. Contributors must hold the rights and consent they offer. The devnet registry is managed by the backend.'),
])
edit('src/pages/Workspace.jsx', [
    ('Preview balance', 'Devnet wallet balance'),
    ('Open preview wallet', 'Connect test wallet'),
    ('LOCAL PREVIEW', 'SOLANA DEVNET'),
])
print('Connected contribution, review, checkout, file and wallet screens to shared state.')
