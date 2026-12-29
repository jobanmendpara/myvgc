# Users bringing their own LLM API key: security risks and liabilities

Researched 2026-12-29 for MyVGC. The question: on the hosted service, a User gives their own LLM API key for reading screenshots, the key stays on their device, and MyVGC's servers never receive or store it. This note recommends; it decides nothing. Building it would need an ADR, because it changes ADR 24. It is not legal advice.

## Recommendation

**Don't build it. Keep reading on the server with the operator's key, a daily limit and a spend cap.**

- **It saves very little.** A read on the default model is estimated at $0.0022 (2 images) to $0.0046 (8 images), thinking excluded ([image-reading-sizes-and-models.md](image-reading-sizes-and-models.md)). A thousand reads is a few dollars.
- **It works technically, but Anthropic advises against it**: "Call the Claude API from your own back end, not from code that runs in your users' browsers" ([Authentication](https://platform.claude.com/docs/en/manage-claude/authentication#browser-based-applications)).
- **"Never sent to our servers" is a promise, not a guarantee.** Our own JavaScript reads the key, so a bug, a bad dependency or a compromised release could take it.
- **We would still carry duties**: what we claim about security, what happens to screenshots, and minors.
- **Few players have an API key.** It needs a developer account with billing, not a Claude subscription. Anthropic does not let third-party apps offer Claude.ai login or use subscription credentials ([Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance)). That few players have one is my judgement.

If it is wanted anyway, see [If we build it](#if-we-build-it).

## Does a direct browser call work?

Yes for Anthropic. A browser request is accepted only with the `anthropic-dangerous-direct-browser-access: true` header, which the TypeScript SDK sends when `dangerouslyAllowBrowser` is `true` ([Authentication](https://platform.claude.com/docs/en/manage-claude/authentication#browser-based-applications)). The SDK disables browsers by default "to avoid exposing your API credentials", and suggests a browser key only for development on your own computer ([TypeScript SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/typescript#browser-usage)). Organizations with zero data retention or HIPAA settings are refused with a 401, so a User with a work key may simply fail (same Authentication page).

How `apps/api/src/team-reader.ts` would carry over:

- `maxRetries: 0` is an ordinary client option ([TypeScript SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/typescript#retries)).
- Server-side `fallbacks` is beta, and Haiku 5.5 (our default) has none ([Refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback)). The page says nothing about browsers: **unverified**, as are structured outputs and images sent from a browser. A short spike with a real key would settle all three.

## Terms: may a User paste a key into MyVGC?

I found nothing in Anthropic's terms that forbids it, and nothing that expressly allows it for a web app.

- The key holder carries the account: "Customer is responsible for all activity under its account" and for its fees ([Commercial Terms](https://www.anthropic.com/legal/commercial-terms), D.5 and H.1). A stolen key costs the User first. That does not stop them claiming it from us if our code leaked it.
- The same terms say "Services under these Terms are not for consumer use". A hobbyist opening an API account for a game sits awkwardly with that. **Legal review.**
- Anthropic warns that giving a tool your key means "you are giving the developer of that tool access to your Claude Console account" ([API key best practices](https://support.claude.com/en/articles/9767949-api-key-best-practices-keeping-your-keys-safe-and-secure)). That is the trust we would ask for.
- Other providers: OpenAI's business agreement says a customer will not "buy, sell, or transfer API keys from, to, or with a third party" ([Services Agreement](https://cdn.openai.com/osa/openai-services-agreement.pdf), §3.3(g)). Whether a key held only in the browser counts is unclear. Gemini's terms bar apps "likely to be accessed by individuals under the age of 18" ([Gemini API terms](https://ai.google.dev/gemini-api/terms-archive/terms_10_07_25), an archived copy), which likely rules Gemini out for a VGC app.

## Security risks

### What the app sends today

The repository sets no Content Security Policy or other security headers (`apps/api/src/app.ts`, `apps/api/src/static.ts`). Whether the production proxy adds any is **unverified**: myvgc.app was not reachable from this research. On the good side, `apps/web` uses no `v-html` and loads no third-party script in `nuxt.config.ts`. It does have one inline theme script, which a strict policy would need to allow by hash.

### Where the key could leak

| Threat | What happens |
| --- | --- |
| Cross-site scripting | Script on our origin reads anything the app can read. "A single Cross-Site Scripting vulnerability can read or write any data in IndexedDB", and `localStorage` is no better ([OWASP HTML5](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html)). OWASP's advice is not to store secrets in either. |
| Compromised npm dependency | It is bundled into our own script, so it runs with full access, and a same-origin CSP does not stop it loading. A `connect-src` allowlist limits where it can send data. |
| Our own release | We, or anyone who takes over the repository, image registry or server, can ship code that reads the key. Every merge releases automatically (ADR 43), though Production moves only when promoted (ADR 50). |
| Browser extensions | Content scripts can read the page's DOM ([Chrome content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts)), so a key typed or shown in a field is exposed. |
| Shared or lost device | Anyone using the browser profile can read stored data ([OWASP HTML5](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html)). Tournament players share and lend devices (my assumption). |

The service worker adds no new reader of the key, but it keeps app code on the device. A fixed bug stays live until the User takes the update, because a new version waits for Reload (`registerType: 'prompt'`).

**Encryption does not fix this.** A non-extractable WebCrypto key stops script exporting that key ([Web Crypto §6](https://www.w3.org/TR/webcrypto-2/)), but the app must still decrypt the API key to send it, so hostile script can do the same. The spec also does not promise key material is encrypted on disk, and OWASP says a non-extractable key does not fully protect against device access or hostile scripts. A passphrase typed for each use would protect a stored key at rest, but not while in use.

### What a stolen key can do

It spends the owner's money on whatever their role and workspace allow, not just screenshot reads. It is not an Admin key ([API keys](https://platform.claude.com/docs/en/manage-claude/api-keys)). Limits are the User's to set, and we cannot check them:

- A workspace-scoped key with an expiry, chosen at creation (3 hours to 30 days, a date, or never) ([API keys](https://platform.claude.com/docs/en/manage-claude/api-keys)).
- A monthly workspace spend limit. A limit on the *default* workspace might not count some usage ([Workspaces](https://platform.claude.com/docs/en/manage-claude/workspaces)), so a separate workspace is safer.
- Care with auto-reload of credits ([best practices](https://support.claude.com/en/articles/9767949-api-key-best-practices-keeping-your-keys-safe-and-secure)).
- Deleting the key if exposed. Anthropic deactivates keys found in public GitHub repositories, which would not catch one stolen from a browser (same page).

## Liabilities

**What we claim.** The FTC says it "can and does take law enforcement action" so that companies live up to promises to safeguard personal information ([FTC](https://www.ftc.gov/news-events/topics/protecting-consumer-privacy-security/privacy-security-enforcement)). "Your key never leaves your device" would be false: it goes to Anthropic. "Your key is secure" overstates what a browser can do. An accurate line is: "Stored in this browser and sent only to Anthropic. Anyone or anything that can run code on this page or use this browser can read it."

**Terms and privacy policy.** `apps/web/app/pages` has no terms or privacy page, and `docs/risks.md` already wants a privacy review before taking payments. BYO would need terms saying that the User's provider bills them, that they manage the key's limits, and what we disclaim. The AGPL's warranty and liability sections ([§15 and §16](https://www.gnu.org/licenses/agpl-3.0.txt)) are about the program as licensed; I would not rely on them to cover a hosted service's Users (**legal review**). The repository also has no top-level `LICENSE` file, although `package.json` and ADR 1 say AGPL-3.0.

**Breach notification.** California's law covers businesses that own or license computerized data, and counts a username or email with a password to an online account as personal information ([Civ. Code 1798.82](https://california.public.law/codes/civil_code_section_1798.82)). An API key alone does not obviously fit, and we would not hold it. That is a narrow comfort: an attack that reads keys in the page can also act as the User's MyVGC account and read Player details. Other states and countries differ (**legal review**).

**GDPR.** Not seeing data does not by itself take us out: "It is not necessary that the controller actually has access to the data" ([EDPB Guidelines 07/2020](https://www.edpb.europa.eu/system/files/documents/2023-10/EDPB_guidelines_202007_controllerprocessor_final_en.pdf), para 45). The Court of Justice held a site operator jointly responsible for data its page caused visitors' browsers to send to a third party ([Fashion ID, C-40/17](https://curia.europa.eu/jcms/upload/docs/application/pdf/2019-07/cp190099en.pdf)). We would choose the provider, prompt and purpose, so we should expect to be a controller for that step (my inference). Under BYO the User, not us, is Anthropic's customer, so our arrangements with Anthropic would not cover those screenshots. Anthropic's stated default is to delete API inputs and outputs within 30 days, longer for flagged content ([retention](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data)).

**Minors.** VGC has junior players. OpenAI allows 13 and over, with a parent's permission under 18 ([Terms of Use](https://openai.com/policies/row-terms-of-use/)); OpenRouter requires 18 ([terms](https://openrouter.ai/terms)). The minimum age for an Anthropic API account is **unverified** (the Commercial Terms name none). Anthropic asks organizations whose products let minors use API-powered features to add safeguards, follow child privacy law such as COPPA, and say that users are dealing with AI ([minors guidance](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors)). That matters for today's server-side reading too.

**Support and accuracy.** Failed reads could be the User's credit, limits, ZDR setting or model access, which we cannot see. If Users pick models or providers, `pnpm accuracy` (ADR 24) covers only the ones we test.

**Repo decisions.** ADR 1 says one edition with no paid-only features, so BYO has to be available to self-hosters too, or be an operator setting. ADR 24 says reading happens through a reader interface in `apps/api` with the operator's key; BYO needs a new ADR.

## Alternatives

| Option | Key exposure to us | Notes |
| --- | --- | --- |
| Operator key, server-side (today) | No User keys at all | `TEAM_READER_DAILY_LIMIT` already exists. Add a workspace spend limit. We pay, and we are Anthropic's customer. |
| Proxy the User's key through our server | We handle every key | Breaks the "never sent" goal. Accidental logging becomes our leak. |
| OpenRouter OAuth PKCE | Same browser risks, smaller blast radius | The User authorizes and a key is issued, billed to their credits ([OAuth](https://openrouter.ai/docs/guides/overview/auth/oauth)). It can carry a credit `limit`, a daily, weekly or monthly reset and `expires_at` ([create code](https://openrouter.ai/docs/api/api-reference/o-auth/create-auth-keys-code)). Adds a second company receiving screenshots, a different API, an age of 18, and accuracy we have not measured. |

## If we build it

1. **Browser reads, server matches.** The browser calls Anthropic and posts only the `SeenTeam` JSON to a new endpoint, which validates it with `seenTeamSchema` and runs `readSeenTeam`. The web app then never loads Showdown's data (it imports only `@myvgc/core/schema`), and the key never reaches us. The instructions and schema would need to move somewhere both sides can import. A forged `SeenTeam` only makes a draft, which passes the usual checks on save.
2. **Keep the key in memory by default.** "Remember on this device" is an explicit choice. Never put it in the Query cache, Data export, logs or error reports, never show it again after entry, and clear it on logout.
3. **Add a strict CSP first**, with `connect-src 'self' https://api.anthropic.com`. This is worth doing without BYO.
4. **Tell Users** to make a dedicated workspace and key, with a spend limit and short expiry.
5. **One provider, one tested model.**
6. **Terms, privacy text and legal review** before launch.

## Not verified

- A real browser call with our request (images, structured output, beta fallbacks).
- Production's response headers.
- Anthropic's API account age minimum.
- OpenAI's and Google's current browser CORS behaviour and key-safety pages.
