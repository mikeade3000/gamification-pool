# Gamification Pool

A web platform where lecturers adapt tested simulations, branching cases and quests for their science classes. Students join with a six-character code and need no account.

Ten programmes, three templates each:

| Programme | Lab simulation | Branching case | Quest |
|---|---|---|---|
| Physics | Which world is this? | The bridge that sways | Rescue at Orbital Station 9 |
| Chemistry | The vinegar case | The bottle with no label | The alchemist’s ledger |
| Industrial Chemistry | Run the ammonia plant | Reactor running hot | Turnaround |
| Astronomy | Take a star’s temperature | A signal from the dish | The lost observatory |
| Materials Science | Pull it until it breaks | The broken crank | Forge of the four realms |
| Mathematics | How much leaked? | The formula that never fails | The vault of proofs |
| Applied Mathematics | Hold back the outbreak | The reservoir forecast | Navigator of the storm |
| Statistics | How big a sample? | The promising remedy | Detective of doubt |
| Actuarial Science | Price a life | The motor book in trouble | The guild of risk |
| Operations Research | The clinic queue | Vaccines before dark | Port of a thousand ships |

## Run it

Needs Node 22.13 or later.

```bash
npm ci
npm start
```

Open http://localhost:8080.

## How it works

1. **Instruct.** A lecturer chooses a programme and describes the lesson.
2. **Blueprint.** Each outcome is shown with its Bloom’s level, activity and evidence. All of it can be edited.
3. **Adapt.** Change the story, the values behind a simulation, the scenes of a case or the questions. Answers are recalculated from the values.
4. **Preview and approve.** Automatic checks must pass, and the lecturer must confirm that they have reviewed the activity. It then gets a code and cannot be changed, so every student has the same version.
5. **Results.** Outcomes met, common mistakes, each student’s score, written answers to mark, and a CSV download.

### The writing assistant (optional)

Without it, the instruction box recognises the activity type, time, year of study, course code, tries and hints. With it, Claude also adapts stories, values and questions to the instruction. To turn it on, set both variables on the server:

| Variable | Value |
|---|---|
| `ANTHROPIC_API_KEY` | a key from the [Claude Console](https://platform.claude.com) |
| `CLAUDE_MODEL` | a model ID from the [models page](https://platform.claude.com/docs/en/about-claude/models/overview) |

Its drafts can only change settings that a lecturer could change by hand, and each lecturer is limited to 40 a day.

### Password reset by email

Off until these are set on the server. While it is off, the sign-in page does not offer it.

| Variable | Value |
|---|---|
| `RESEND_API_KEY` | an API key from [Resend](https://resend.com) with sending access |
| `MAIL_FROM` | a sender on a domain verified in Resend, such as `Gamification Pool <noreply@example.edu>` |
| `PUBLIC_URL` | the address of this site. Required on Node, optional on Cloudflare |

On Cloudflare, add them to the Worker under **Settings**, then **Variables and Secrets**, as secrets.

## Host it

**Cloudflare Workers, from your computer**

```bash
npm ci
```

```bash
npx wrangler login
```

```bash
npm run worker:deploy
```

To host your own copy, first remove `database_id` from `wrangler.jsonc`. The first deployment then creates the D1 database.

**Cloudflare Workers, from GitHub.** Create a D1 database called `gamification-pool` in the Cloudflare dashboard and put its ID in `wrangler.jsonc` as `database_id`. Then create a Worker from this repository. It must be named `gamification-pool`. The ID is needed because the token Cloudflare creates for GitHub builds does not list D1 access.

**Any Node server or container.** Use the `Dockerfile` or `npm start` behind an HTTPS proxy. Keep the `data` folder on permanent storage and back it up.

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `8080` | Port to listen on |
| `DB_FILE` | `./data/pool.db` | SQLite database file |
| `TRUST_PROXY` | off | Set to `1` only behind a proxy that sets `X-Forwarded-For` and `X-Forwarded-Proto`. Needed for secure cookies |

**Static hosting only.** The `public` folder works by itself as a demonstration: every template can be played, with no accounts or saved results.

## Test it

```bash
npm test
```

The engine tests solve every lab from its instrument readings, over many random lecturer settings, and compare the models with independent results. `scripts/browser-check.cjs` plays all 30 activities in a real browser on desktop and phone sizes.

## Limits to know about

- Marking happens on the server, but the marking rules are also in the page so that previews work. A determined student could read them. Use it for learning and practice, not for examinations.
- Sign-up does not check that an email address belongs to the person. A mistyped address cannot receive a reset link.
- Models are simplified for teaching. Each lab states its assumptions. A subject expert should review an activity before students use it.

## Where things are

| Path | What it holds |
|---|---|
| `public/shared/labs.js`, `cases.js`, `quests.js` | The 30 templates |
| `public/shared/core.js` | Marking, scoring and checks, used by both browser and server |
| `public/js/` | Pages, player and simulation pictures |
| `server/app.js` | The API; `node.js` and `worker.js` run it on Node and Cloudflare |

The Inter typeface is included under the SIL Open Font License (`public/fonts/LICENSE.txt`).
