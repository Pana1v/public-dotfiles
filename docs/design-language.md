# Design language

One rule covers every screen in this repo and every page Claude builds for me:
**each visual choice must earn its place.** A flourish shows state, shows
hierarchy, or points at the next action. If it does none of those, cut it.

Personality comes from the subject, not from decoration. The smell is generic
decoration that any template would add, not decoration as such.

> If a design choice only exists to announce that the creator knew how to make it, delete it.

Sources: Ahmad Shadeed, [The web is losing its personality](https://ishadeed.com/article/web-personality/),
and [LLM UI Smells & How to Avoid Them](https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb).
[Themes](themes.md) holds the colour rules.

## Process

1. **Content first.** Write the content yourself as a list, sketch or wireframe
   before any styling. A first draft that already looks finished anchors you
   and blocks better ideas.
2. **Find the character.** Ask what the subject looks and feels like. Shadeed
   asks: if the brand were a person, what would they wear? What does the shop
   feel like when you walk in? What is the coffee bag made of? The answers pick
   the texture, type and imagery.
3. **Match the medium and domain.** An inventory tracker should not look like an
   apothecary catalogue. A robot dashboard should look like an instrument.
4. **Keep the conventions.** Navigation, buttons, calls to action and form
   controls stay standard. Users rely on them. Put the personality in
   typography, imagery, illustration and colour.
5. **Run the blur test.** Blur the screen. If you can no longer tell what the
   product is or who made it, it has no personality. Shadeed shows a fintech,
   a coffee roaster and a dry cleaner that are one template under blur.
6. **Keep AI on the repetitive parts.** Boilerplate, dependencies, data files and
   the first rough layout. Tune the CSS details by hand, and check every AI first
   draft against the smell tables below.

## Tool surfaces and ambient surfaces

The two sources pull in different directions. The gist wants restraint, Shadeed
wants personality. In this repo they split by surface:

| Surface | Examples here | Decoration |
|---|---|---|
| Tool | Docs site, sysmon dropdown, start page search, rofi, any page I work in | Only when it shows state, hierarchy or the next action |
| Ambient | Wallpaper, lock screen, conky wings, boot splash | Personality is welcome. It must honour reduced motion and never hide real state |

## Visual smells

| Smell | Looks like | Fix |
|---|---|---|
| Eyebrow labels | Tiny uppercase mono tag above a heading (`01 // OVERVIEW`, `// SYSTEM STATUS`), or a pill with a rocket emoji above the hero title | Delete it. The heading alone says what the section is. Mono is for terminal output, serial numbers and tabular figures |
| Gradient text | Headline filled with a left-to-right gradient | Solid colour |
| Gradient blobs | Blurred colour "aurora" blobs behind content, worse when animated | Flat background |
| Blur-in headlines | Headline fades in from a blur on load or on scroll | Render it static |
| Glass and parallax | Backdrop blur panels, scroll parallax with no story | Cut them |
| Purple default | Indigo or violet primary (`#6366f1`, `#8b5cf6`), 135 degree gradients | High-contrast neutrals and one deliberate accent from the palette |
| "Tasteful AI" | Cream paper (`#FBF9F5`), editorial serif (Fraunces, Playfair, Cormorant) with JetBrains Mono, terracotta or sage, `//` on headings | Match the medium and domain. The counter-trend is now its own average |
| Fake telemetry | `LIVE`, `SYNCED`, `ACTIVE`, `VERIFIED` pills and pulsing dots on static or always-true state | Badges only for non-default state: `DISCONNECTED`, `ERROR`, `SYNCING (3 left)`. Animate only while work is in flight |
| Card inception | Cards in cards, notch or pill "fingernail" tabs, a dozen identical bordered cards on an auto-fit grid | Separate with spacing, rules and type scale. Make the primary area large and the secondary details compact |
| Cut-off shadows | A child's shadow clipped by a parent with `overflow: hidden` or `clip` | Pad the clipping parent or move the shadow. Check the edges |
| Default select arrow | Native arrow jammed against the right edge | Set the padding and arrow position |
| Emoji icons | Emoji before headings, nav items, bullets and buttons | No emoji in UI. Where an icon adds meaning, use one single-weight set (Lucide, Phosphor, Heroicons) |

## Copy smells

| Smell | Looks like | Fix |
|---|---|---|
| Context leakage | The UI explains its stack or its brief: "Built with Hugo", "Processed locally in your browser" on an internal tool, "One campus. One app.", "Real services, no mocks" in test names | Read every string as the user. Delete what they do not need |
| Server state | "Your upload is in the queue", "Not processed yet" | Say what it means for the person: what they can do, or what to expect |
| Field names as labels | `Save 3 contacts as known people`, straight from `relation: known` | Name the action in the user's words |
| Marketing verbs | Elevate, supercharge, unleash, streamline, empower, unlock, transform, seamless, intuitive | Literal verbs: "Assign bugs, track progress, and ship updates." |
| Empty formulas | "It's not just a dashboard, it's your command center." | Say what it is |
| Slogan stacks | A login screen with four taglines | One heading, or none |
| Negation lists | "No fluff. No old beans." | Say what it does |
| Echo hints | A sentence beside a button that repeats the button | Sharpen the label and drop the sentence: `Add a known value` |
| Instruction buttons | A disabled button labelled `Select items to import` | Label the action, `Import`, and disable it |
| Greeting fluff | "Welcome back, Alex! Ready to unleash today's potential?" | The page name: "Projects", "Open tasks" |

## Why AI output looks like this

- **Statistical mean.** Models were trained on the same templates, UI kits,
  component libraries (Tailwind UI, shadcn), Linear clones and conversion
  playbooks. Unprompted, they return the average of them.
- **Flashy beats quiet.** Hasty raters reward output that looks high-effort at a
  glance, so badges, gradients and slogans score well.
- **Context leakage.** The model cannot separate its instructions from what the
  user should read. "Make it run client-side" becomes a header.
- **Nothing new.** Bootstrap and ThemeForest did the same in the 2010s, then
  Tailwind and shadcn. AI only made it instant.

## Ship checklist

| Check | Pass | Red flag |
|---|---|---|
| Content | The content was written before the styling | Styling a one-shot draft |
| Motivation | Every animation, gradient and border shows state or hierarchy | "It looked too plain without it" |
| Blur test | Blurred, the screen still reads as this product | Blurred, it could sell anything |
| Eyebrows | Mono only for terminal output, serials and numbers | `01 // OVERVIEW` above an H2 |
| Telemetry | Badges only for dynamic or non-default state | Pulsing green dot on a static page |
| Leakage | Copy is about the user's task | "Built with modern React hooks" |
| Voice | Plain nouns and verbs | Elevate, unleash, seamless |
| Containers | Whitespace and type contrast build the layout | A grid of identical rounded cards |
| Icons | None, or one single-weight set with a job | Emoji on headings and buttons |
| Edges | Shadows, select arrows and overflow checked by eye | Clipped shadows, default arrows |
| Colour | [Themes](themes.md) rules: text white to grey, contrast at least 4.5:1 | Accent-coloured body text |

## Already in the rice

- One accent per palette, text on the white-to-grey roles. See [Themes](themes.md).
- Tabular mono figures in sysmon-flair and the start page clock, so values do not jitter.
- sysmon-flair glow follows CPU heat, and idle stays dim.
- The start page rain stops under reduced motion, or when a palette sets `--ascii: none`.
