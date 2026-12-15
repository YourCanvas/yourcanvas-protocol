# The package format (source format 27)

A package describes one website for the Your Canvas connection engine: where the browser may go, how the engine
recognises the signed-in account, and the operations (typed reads and actions) a person and their assistant can use.
Reading is free; an action waits for the person's approval of exactly its input.

The format is `package.schema.json` (JSON Schema 2020-12) plus the rules at the end of this document, which a schema
cannot express. The engine checks every package against both and refuses a broken one, naming the rule. This folder
and every package are MIT (see `LICENSE`).

## A package

A folder with exactly these files; nothing else in it is read:

```text
<package>/source.json              the source
<package>/operations/<id>.json     one file per operation, named after its id
<package>/words.<tag>.json         optional: the texts for a person in another language (see words)
<package>/LICENSE                  MIT
```

`source.json` and the operations are in English, the package's own language.

A package carries no logo or icon of its site. The site's icon is its favicon, which the gallery serves apart from the
packages, from `source.site`; for a source without a site the gallery may serve an icon of its own.

There is no page code. An operation is a list of steps, and it reads pages only through `extract`, a description the
engine's own fixed reader carries out.

## source.json

```json
{
  "id": "webmail",
  "name": "Test webmail",
  "category": "mail",
  "settings": { "type": "object", "properties": { "server": { "type": "string", "format": "url" } }, "required": ["server"] },
  "origins": ["{settings.server}"],
  "operationOrigins": ["{settings.server}"],
  "login": { "url": "{settings.server}/login" },
  "account": { "page": "#account-email" },
  "signedOut": "#login-form",
  "challenge": "#challenge",
  "requests": [{ "method": "POST", "origin": "{settings.server}", "path": "/api/rows/*" }],
  "pacing": { "minIntervalMs": 2000 }
}
```

- `source.id`: the source's id, unique in the engine: lowercase letters, digits, `.`, `_` and `-`. An id that begins
  with `imported.` is kept for a source a person imports from a file someone shared (`readShared` in `src/bundle.ts`): the
  engine adds such a source under `imported.` and its own id, and no gallery package may have one.
- `source.name`: the site's name as the person knows it; at most 60 characters.
- `source.origins`: what the browser may load. Each entry is an origin (`https://mail.example.test`, no path, no `.` at
  the end of its host) and stands for exactly that address: its scheme, host and port, no other host of its site and
  no subdomain. List every address the pages need (their scripts, styles, fonts, pictures, the hosts their reads call);
  the engine names each address a page asked for and it refused as off the list (a read's `unlisted`), so a list is
  completed from those, never widened.
  An entry may also be a narrow pattern (source format 14), `https://*.cdn.whatsapp.net`, for a site that loads from
  hosts it numbers by region: it stands for every https origin on the default port whose host is exactly one label more
  than its suffix (`media-ams2-1.cdn.whatsapp.net`), never a host with a further dot (`a.b.cdn.whatsapp.net`) or the
  suffix itself. Only in `origins` and `loginOrigins` (rule `narrow-pattern`); never in `operationOrigins`, `requests`,
  `sockets`, `login.url`, `pictureOrigins` or a setting's value. A person sees the pattern as it is written.
- `source.loginOrigins`: origins the browser may also load while a person signs in, such as a robot check on another
  site or the service a site signs in through ("Continue with Google": `https://accounts.google.com`), each exactly
  that address or a narrow pattern, as `origins`. Never during a run; a run whose page is sent to one of them reads as signed out.
- `source.operationOrigins`: where an operation may go. Exact origins, no subdomains. Every page an operation lands
  on, redirects and pages reached by a click included, must be on this list, or the run stops.
- `source.login`: where a sign-in starts.
- `login.url`: the address the sign-in browser opens. The person signs in there themselves; the format holds no
  sign-in selectors.
- `source.account`: an `extract` value (see below) that gives the account's name, such as its address or handle, and nothing else: the first sign-in names the account with it, trimmed, so use `after` and `before` where the page shows more (`Google Account: Anna (anna@mail.test)` with `after` `(` and `before` `)`; an `href` of `/anna` with `after` `/`). From source format 18 it may be a list of such values tried in order, the first with a value winning, as an `extract` field may; one of them may read the page's `localStorage` instead (`storageField`); and it is optional: a sign-in without a name still counts, and the account takes the source's own name. Nobody types the name. Every later check, of a sign-in again and of every page a run reads, refuses a page whose text does not hold that name whole and in any case: with no letter, digit or `_ - + @` right before or after it (an `@` may come before it, as in a handle), nor a `.` with one of those beyond it. So `Anna (anna@mail.test)`, `/anna` and `@anna` hold `anna`; `joanna`, `anna.smith` and `anna@mail.test.au` do not.
- `source.signedOut`: a selector present only when nobody is signed in.
- `source.signedIn`: optional (source format 12): a selector present only when someone is signed in and the page is
  ready, such as the chat list. With it, a page that does not have it is not complete yet, whatever else it shows.
- `source.accountOpen`: optional (source format 12): for a site that shows its account's name on none of its own pages,
  only in a panel that clicks open (WhatsApp's profile): one to three elements clicked in turn when a sign-in ends and
  `account` gives no name, before `account` is read again. From source format 18 it may be up to three such paths,
  tried in turn until one shows a name. A step that is not there within 3 seconds ends its path. It needs `signedIn`
  and `account`. Every later page is then checked with `challenge`, `signedOut` and `signedIn`, not the name: such a
  site holds one account per profile, and another would need a new sign-in.
- `source.accountResponse`: optional (source format 18): up to three responses the sign-in check's page receives
  anyway, such as the "who am I" a site's own script fetches when it loads, each matched as a `requests` entry is (its
  method, exact origin, path with `*` for one segment, and query). A 2xx answer that matches and holds a name at
  `name` means signed in, and names the account. No extra request is sent. Its origin is on `origins`.
- `accountResponse.method`: optional: the method, in capitals; GET when not given.
- `accountResponse.origin`: the exact origin, or a whole-origin setting.
- `accountResponse.path`: the path, starting with `/`; a `*` stands for exactly one segment.
- `accountResponse.query`: optional: query keys that must have exactly these values. Other keys are free.
- `accountResponse.json`: optional (source format 23): top-level string fields of the request's JSON object body that
  must equal these values, as `request.json`. Arrays, batches, non-JSON and missing bodies never match.
- `accountResponse.name`: where the JSON body holds the name (`jsonNameAt`), or a list of such places tried in order.
- `source.accountStatus`: optional (source format 18): one address on `origins` the sign-in check asks for with GET
  from its page once that has loaded, in the account's own browser and never from a cache, for a site whose pages
  say too little. Only its first answer counts: a redirect is not followed, and nothing in it runs. A 2xx with a name
  at `name` means signed in; one without `name` counts only when the page has said nothing by the end of the check.
  A 401 or 403, or a redirect to `login.url`, to a `loginOrigins` origin or under `signedOut`, means signed out,
  unless the page shows it is signed in or asks for a person. Anything else says nothing.
- `accountStatus.url`: the address: a GET that changes nothing, never the sign-in page itself.
- `accountStatus.name`: optional: where its JSON body holds the name, as `accountResponse.name`.
- `accountStatus.signedOut`: optional: a path prefix on `url`'s origin, such as `/login/`, that a redirect to means
  signed out, for a site whose `login.url` is not its sign-in page.
- `storageField.storage`: in `source.account` only (source format 18): the key of a value in the page's
  `localStorage`, such as `last-wid-md`, read as a text, only on a page of `operationOrigins` or `login.url`'s origin.
  No operation reads the page's storage, and a source shared as a file may not either.
- `storageField.after`: optional: only what follows the first occurrence of this text.
- `storageField.before`: optional: only what comes before the first occurrence of this text.
- `jsonNameAt.path`: where the name is in a JSON body, as an open field's `path`: names and list positions, by dots
  (`data.viewer.user_results.result.core.screen_name`). The value is a text that is not empty, or a number.
- `source.sockets`: optional (source format 12): the WebSockets a site's pages need to show anything at all, such as
  a chat site whose messages come only over one. Each entry is an exact origin (`origin`) and path (`path`, no
  query). During the source's reads and actions only these may open, on their host and port alone, and a page that
  opens any other WebSocket, or one of these at another path, stops the run; they close when the run ends. What goes
  over a socket cannot be told apart, so for such a source the request list no longer proves that a read sends
  nothing: its steps do (a read has no acting click and presses no key).
- `socket.origin`: the exact origin: `wss://`, or `ws://` for a site on a home network as an `http` origin is, with its
  host and maybe a port.
- `socket.path`: the exact path, starting with `/`, without a query.
- `source.challenge`: optional; a selector present when the site asks for a person (a robot check, a second step).
  On every page the engine reads `challenge`, then `signedOut`, then `account`. A page that shows none of the three
  is not complete yet, and the engine waits.
- `source.settings`: a JSON Schema of what a person fills in per account, such as the address of a self-hosted site.
  A setting is fixed once the account is added; another value is another account. A setting with
  `"format": "url"` must be a whole origin (`http` or `https`, a host that does not end in a `.` and maybe a port, nothing more); only such a
  setting may stand for an origin (see templates).
- `source.settings.type`: always `"object"`; each setting is one of its `properties`.
- `source.requests`: the request list: the requests other than GET, HEAD and OPTIONS that count as reading. During a
  read everything else that is not GET, HEAD or OPTIONS is refused, WebSockets included (except the source's own
  `sockets`); a source without a list reads with GET, HEAD and OPTIONS only. Only a person writes this list. It may also name a request that is no read
  but that the site's pages send to keep the account usable, such as the site's own robot check or the rotation of
  its session cookies; never one that changes what the account holds. Name such a request as narrowly as the entry
  allows: its method, its exact origin and its whole path.
- `request.method`: the method, in capitals; not GET, HEAD or OPTIONS (those always pass).
- `request.origin`: the exact origin the request goes to, or a whole-origin setting.
- `request.path`: the path, starting with `/`. A `*` stands for exactly one segment: `/api/rows/*` matches
  `/api/rows/starred`, not `/api/rows/starred/2`. Everything else must be equal.
- `request.query`: optional; query keys that must have exactly these values. Other keys are free.
- `request.json`: optional (source format 23): top-level string fields of a JSON object body that must equal these
  values, such as `{"operationName": "fetchPlaylistMetadata"}` for a single-endpoint GraphQL or JSON-RPC site. Other
  fields are free. Arrays, batches, non-JSON and missing bodies never match. Came with source format 23.
- `source.category`: what the source is for, the one group a client lists it under: `social`, `mail`, `news`,
  `weather`, `money`, `home`, `government`, `tools`, `work`, `media` (films, music, video, podcasts), `travel`,
  `shopping` or `sport`. Exactly one. It is an id: the group's name in each language is
  the client's, so a words file has no place for it. It is part of `source.json`, so changing it changes every
  operation's digest.
- `source.countries`: optional: the countries the source is about, as ISO 3166-1 alpha-2 codes in capitals (`NL`, `BE`),
  so a client need not suggest a Dutch source to someone in Belgium. Without it the source is about everywhere. It says
  nothing about the language of the site or of its words.
- `source.site`: optional: the https address of the site whose icon the source shows, such as `https://www.yr.no`.
  The gallery's build takes the favicon from there; the engine never visits it.
- `source.about`: optional (source format 15): one sentence for the person on what the source is for, benefit first,
  such as "News and posts from any site's RSS or Atom feed." At most 200 characters. Part of `source.json`, so changing
  it changes every operation's digest.
- `source.via`: optional (source format 15): how the source reads, in a few words a client shows after its own word
  for via, such as `RSS or Atom`, `iCal` or `the website`. At most 60 characters.
- `source.contact`: for its reads without an account only, as `openSource.contact` (see reads without an account in a
  source with one).
- `source.credit`: for its reads without an account only, as `openSource.credit`.
- `source.pictureOrigins`: for its reads without an account only, as `openSource.pictureOrigins`.
- `source.signIn`: optional: the sign-in the source shares with the other sources that name the
  same one, such as `google` for Gmail, a calendar and YouTube: one sign-in for them all. A person's accounts of such
  sources with the same account name share one profile, so one sign-in serves them, one run at a time; what the engine
  last knew of that sign-in holds for each of them. Each run still keeps to its own source's origins. Lowercase letters,
  digits and `-`, at most 30.
- `source.pacing`: how often the engine may run on one account; `minRefetchMs` as an open source's, for its reads
  without an account.
- `pacing.minIntervalMs`: optional, best left out: the shortest time between the starts of two runs on one account, in
  milliseconds. Left out, the engine's one second holds for every source. A person may set an account's own, from half
  a second to 10 seconds (the connection engine's `PUT /accounts/{id}/pacing`). A read the person starts runs at once.
  After a run that met a robot check the engine waits longer before the next, doubling up to a minute.
- `pacing.actionsPerDay`: optional: at most this many actions on one account in any 24 hours, from 1 to 100. An
  action counts from its acting click, and while it waits for approval or runs; asking for one more is refused until
  the oldest of them is 24 hours old. It is the source's default: a person may set an account's own, from no limit to
  100 (the connection engine's `PUT /accounts/{id}/pacing`), which then holds instead.
- `pacing.minActionIntervalMs`: optional: the shortest time from one action's acting click on an account to the next
  action's, in milliseconds, at most an hour. An approved action waits for it; reads do not. It is the source's
  default: a person may set an account's own, as for `actionsPerDay`, from no wait to an hour.
- `pacing.minRefetchMs`: for a source with an account, for its reads without an account only, as `openPacing.minRefetchMs`.

### The sign-in check

When a sign-in ends the engine opens `login.url` in the account's browser and takes the first clear answer, in this
order. Came with source format 18.

1. A response in `accountResponse` the page received from the site, not from a cache: signed in, named.
2. The answer to `accountStatus`: signed in and named, or signed out. The page wins over its signed out.
3. The page: `challenge` is a robot check; `signedOut`, seen for 5 seconds, is signed out; `signedIn` (without it, a
   value of `account`) is signed in.
4. Once signed in without a name: `account`, then each path of `accountOpen`. No name is still signed in.

Signed out comes only from `accountStatus` or `signedOut`. A name found must hold the account's own, when it has one;
an account with a name of its own whose source has no `accountOpen` also needs that name shown, as before. A name is
one line of at most 120 characters that does not look like a token.

## operations/&lt;id&gt;.json

- `operation.id`: the operation's id within its source; the file is named `<id>.json`.
- `operation.title`: a short title for the person; at most 100 characters.
- `operation.description`: what it does, in plain words, including what it changes on the site as a side effect
  (opening a message marks it read). The model reads it, so it stays English in every language, as do the
  descriptions in `input` and `output`.
- `operation.effect`: `"read"` or `"action"`. A read runs without asking. An action runs once per approval of
  exactly its input.
- `operation.input`: a JSON Schema 2020-12 of the input.
- `operation.output`: a JSON Schema 2020-12 of the output; the engine checks every result against it.
- `operation.steps`: what the engine does, in order (see steps).
- `operation.returns`: the name (`as`) of the `extract` step whose result is the output. When an operation reads the
  same name twice, the last one counts.
- `operation.limit`: for a list, at most this many rows: a whole number up to the engine's ceiling (500), or one input
  placeholder such as `"{input.limit}"`. Without a value for the placeholder, the `default` of the input field it names
  holds (a whole number from 1 to 500, such as a site's first page, so a read without a limit reads no further), else
  the ceiling.
- `operation.more`: for a list, how the engine gets more rows inside one call (see lists).
- `operation.empty`: for a list, what shows that it is empty. Without it, an empty list is never verified.
- `operation.readBack`: for an action, required, at least one: what the page shows and will send, read just before the
  acting click.
- `operation.confirm`: for an action, optional: a list read that confirms the receipt.
- `operation.sendsOut`: for an action, optional: `true` when it sends something to someone else, such as a mail, a
  reply, a forward or a post. Before the person lets it run without asking, the app says in one line that what the
  assistant read could then reach others through it.

### Lists

A read is a list when the `extract` it returns has exactly one field, and that field is a list (`each`). Its rows are
the list's rows; `limit`, `more` and `empty` are only for lists.

- `more.scroll`: the element that scrolls. The engine scrolls it until a fixed number of scrolls brings no new row.
- `more.next`: the link or button to the next page. The engine follows it until there is none.
- `more.key`: the field of the row that tells rows apart. Rows are collected without duplicates by this key, and rows
  the page has already removed are kept. The result says `end: true` when the page showed nothing more, `end: false`
  when the read stopped at `limit` or at the time budget. A list with `more` needs a `limit`.
- `empty.selector`: an element present only when the list is empty.
- `empty.text`: a text the page shows when the list is empty, such as "Nothing in Spam.". With `selector` too, the
  text must be in that element.

### Actions

- `readBack.selector`: the element read just before the acting click; the page must have exactly one, or the run fails
  before the click. A form field gives its current value, compared exactly. Any other element gives its text as a
  person sees it, compared line by line: spaces within a line count as one, blank lines between two as one, and a
  line break is never a space (Chromium reads a contenteditable box with an empty line as two). Such an element is a
  contenteditable box the action typed into, or what names the action's target, such as the subject and the sender
  of the mail it archives, so the click lands on the mail the person approved. With `entries`, the element that holds
  the entries.
- `readBack.input`: the input field it must equal. An element whose input field the input leaves out must be empty: a
  site that adds a recipient of its own makes the run fail before the click. `readBack` reads live values only for
  this comparison; `extract` never reads form fields.
- `readBack.entries`: optional: the entries inside `selector`, such as a recipient's chips: their texts, in order, must
  equal the input's value split at its commas. A `selector` with no entries is an empty list.
- `readBack.get`: optional: an attribute read instead of the text, `@` and its name, compared exactly: of the element,
  or with `entries` of each entry, such as a chip that shows a contact's name and holds the address it sends to in
  `@data-hovercard-id`. An element or entry without the attribute reads as empty.
- `readBack.without`: optional: the elements inside `selector` left out of its text, such as the signature and the
  quoted mail a site puts in the box below what the action typed: the rest must equal the input, as an element's text
  is compared. Not with `entries` or `get`.
- `confirm.operation`: a list read of the same source, run after the action.
- `confirm.input`: its input. Text values may hold templates, filled from the action's input and results.
- `confirm.pairs`: the fields that must be equal between one row of that list and the receipt, or the input; two times
  are compared at the precision both show (to the minute when one shows only the minute). Without a matching row the
  action stays `uncertain`.
- `confirm.absent`: optional (source format 27): the action removes something, such as a message deleted or a song
  taken out of a library, so it is confirmed when no row matches. Its value is the end of the list the read always
  shows: `last` for a chat that opens at its newest messages, `first` for a list read from its top. The engine runs
  the read before the action's steps too, and only a row it showed then counts. When the row was not in the read
  before (older than the list shows, or the read failed), the action ends as one without `confirm`. A row still there
  after leaves it `uncertain`, as does a read after that does not reach past where the row was: it must still show a
  row the read before showed farther from that end than the row; a `last` read that stops at its limit kept its first
  rows, so it proves nothing. Its pairs name only input fields, and its `input`
  templates only the action's input and settings, as there are no results yet before the steps. A release that reads
  format 26 skips a source that uses it.
- `pair.row`: a field of the confirm read's rows.
- `pair.receipt`: a field of the receipt: the action's returned `extract`. A pair has `receipt` or `input`.
- `pair.input`: a field of the action's input, such as the text a message sends, so the row confirms what was approved
  and not only what the page showed after the click (source format 12). Each run of white space counts as one space,
  and a `…` or `...` that ends the row is left off. A list often shows a text as a snippet, cut short or running on
  into a signature or a quote: the row matches when one of the two starts with the other, over at least 12 characters
  or the whole input, and a row that runs on goes on with a space after the input.

## Steps

Each step has exactly one of `goto`, `wait`, `fill`, `click`, `reveal` and `extract`. The first step is a `goto`. The
engine checks the account on every page an operation lands on, and decides itself when a page is complete.

- `goto.goto`: an address template, or a list of them: the first whose placeholders all have a value (not missing,
  `null` or `""`) is taken. A relative address resolves against the first of `operationOrigins`. It may have a `#`
  part, as in `/mail/u/0/#all/{input.id}`; the browser never sends that part.
- `goto.query`: query parameters added to the address: a template (left out when its value is missing), or a `when`.
- `when.when`: a placeholder path such as `input.unreadOnly`; the parameter is added only when its value is true.
- `when.value`: the fixed value added.
- `wait.wait`: a selector; the step waits until it is on the page.
- `fill.fill`: in an action before its acting click, the field the engine types into. In a read (source format 12),
  only a one-line search or text box: the engine checks on the page that it is an `<input>` of type `text` or
  `search`, and refuses a value with a line break; such a fill has no `press` and no `entries`, so it never submits
  anything itself.
- `fill.value`: the template typed in. A value the input leaves out types nothing. The field is a form field or a
  contenteditable element.
- `fill.press`: optional: `Enter` or `Tab`, pressed in the field after the value, as a person would (a site that makes
  a recipient a chip only on Enter); not when nothing was typed. A request it sets off that is not reading is refused,
  as one while typing is (a draft a site saves as it is typed, a form sent early): nothing leaves before the acting
  click, and the refusal alone does not end the run.
- `fill.acts`: optional (source format 23): `true` when the `press` is the action's acting step, for a site that sends
  on a key and has no button (Discord). The key is `Enter` or `Mod+Enter` (Ctrl, or Cmd on a Mac), never `Tab` and
  never with `entries`; `Mod+Enter` only here. Typing comes first, as any fill's. Then, just before the press, the
  `readBack` is checked, and the field must still have the focus and hold exactly the typed value, or the run fails
  before anything is sent. The engine presses once, inside the acting window, and never again. The field must then
  clear: one that still holds the text leaves the action uncertain ("not confirmed"), never done.
- `fill.entries`: optional: `true` when the value is a list: it is split at its commas, and each entry is typed in turn,
  each followed by `press`, which it needs (a site that makes one chip per Enter of what was typed). A value with no
  entry types nothing.
- `click.click`: the element the engine clicks.
- `click.acts`: `true` on the acting click: the one click that makes an action happen. After it come only `wait` and
  `extract`. An action has exactly one acting step: a click, or a press (`fill.acts`).
- `reveal.reveal`: (source format 25) the element the engine hovers or right-clicks, so that controls the site shows
  only then appear, such as a message's menu (Telegram: right-click a message, then Delete). A selector, scoped as a
  click's is, such as `.bubble[data-mid='{input.id}']`. It is a preparing step, in a read or in an action before its
  acting step, and never acts itself: what it reveals is clicked by the steps after it, and in an action the acting
  step still comes last and still waits for the person's approval. A write it sets off is held as one a click
  before the acting step sets off is: refused, unless the source lists that request or it goes over one of the
  source's `sockets`. When the element is not on the page, or cannot be hovered or right-clicked, the run fails
  there, before any acting step. A release that reads format 24 skips a source that uses it.
- `reveal.by`: `hover` (the pointer rests on the element) or `right-click` (the element's context menu opens, as a
  right-click by a person opens it).
- `extract.extract`: what to read (see extract).
- `extract.as`: the name of the result, for `returns` and later templates. Not `input` or `settings`.

## Templates

`{input.x}` is a field of the input, `{settings.x}` a setting of the account, `{<as>.path}` a value of an earlier
`extract`. Each must name something there is.

- A whole-origin setting (`"format": "url"`) stands only at the start of an address or as a whole entry of an origin
  list (`origins`, `loginOrigins`, `operationOrigins`, `requests[].origin`): `{settings.server}/inbox`. It is checked
  as an origin and put in as it is. Anywhere else it is refused.
- Every other template in an address is URL-encoded as a part of the address, so a value cannot add a path, a query
  or a `#`.
- `{input.x}` may also appear inside a selector, where the engine escapes it as a CSS value, and so may a value of an
  earlier `extract` (source format 12), such as the last message's id read before an acting click, to wait for a newer
  one after it; no other template may.
- `source.json` takes settings only, and only in addresses.

## extract

An `extract` maps result names to fields. A field is read from its row (at the top, the whole page), or is a list of
fields tried in order, the first with a value winning. Without a `default`, a missing value fails the read. Result
names are letters, digits and `_`, never `__proto__`.

```json
{"extract": {"items": {"css": "section.list li.update", "skip": {"css": ".badge", "text": "Ad"}, "each": {
  "id":      {"get": "@data-id"},
  "list":    {"up": "section.list", "css": "h2.list-name"},
  "subject": {"css": ".subject", "without": ".tag"},
  "at":      {"css": "time.when", "type": "date"},
  "size":    {"css": ".size", "type": "number", "default": null}}}}, "as": "updates"}
```

Where to look, at most one of `css`, `up`, `page` and `self`, except `up` with `css`; without one, the row itself.
`css` and `page` reach into open shadow roots by themselves, and a selector may cross from a host into its root
(`#addressbook li.contact`); `up` climbs from a shadow root to its host. A closed shadow root fails the read with a
plain reason.

- `field.css`: the elements inside the row that match; after `up`, inside that ancestor.
- `field.up`: the row's ancestors that match, nearest first. With `css`, the nearest one is where `css` looks.
- `field.page`: the elements anywhere on the page that match.
- `field.self`: the row itself, only when it matches.
- `field.each`: makes the field a list: one row per element found, each read with these fields.
- `field.skip`: a list: rows that match are left out.
- `field.only`: a list: only rows that match are kept.
- `rowMatch.text`: instead of a selector, `skip` and `only` take `{"text": …}`: the row matches when its text
  contains this text (no patterns).
- `rowMatch.css`: with `text`, the element inside the row whose text is looked at.
- `field.get`: a value of the first element found: its visible text (`"text"`, the default) or an attribute
  (`"@href"`); or of all found: `"count"` or `"exists"`.
- `field.without`: a text value: the text without the child elements that match, such as a tag inside a subject.
- `field.after`: a text value: only what follows the first occurrence of this text.
- `field.before`: a text value: only what comes before the first occurrence of this text (after `after`).
- `field.type`: what the text is read as: `"text"` (default), `"number"`, `"date"`, `"url"`, `"picture"`, `"markup"`
  or `"host"`; the last two as an open source's (`openField.type`), such as a post's text old Reddit keeps as HTML in
  an attribute.
  - A number may have separators and a suffix: "1,234" is 1234, "1.2k" is 1200, "4,5M" is 4500000.
  - A date is read against the time of the read, in the profile's language and time zone: "5m", "Today 16:02",
    "vr 20 nov" and "3 Mar 2025" all read, in the profile's language or English. A date without a year is the most
    recent one not in the future, and so is a weekday alone ("maandag", "Tue 14:05"); a date without a time stays a date (`2026-11-20`), a moment is ISO 8601 in UTC; a
    year and month alone is not a date. What cannot be read fails the field.
  - A url is made absolute against the page.
  - A picture is an address too, such as an `<img>`'s `@src`. Once the read is verified the engine takes the picture
    the page loaded and gives its id in place of the address: 64 lower-case hex characters, the SHA-256 of
    its bytes, which the app draws through the engine. The engine makes no request for it: it is the image the page
    itself loaded at that address. Only a read has one, and it says `"default": null`: a picture the engine does not
    take (one the page did not load, not https, not PNG, JPEG, WebP or GIF, over 1 MB) is null and never fails the read.
    Its output schema allows null.
  - A picture the page holds itself is taken too, without a request: an `<img>` whose address is `blob:` or `data:`,
    and a field without `get` takes what its element shows: an `<img>`'s address, what a `<canvas>` draws, a
    `<video>`'s poster or else the frame it shows, or the picture another element's style sets as its background.
    A blurred preview the site shows before a download is what is taken: the engine never clicks to load more.
  - A field on a `<video>` with `"get": "@src"` takes the clip itself when the page holds it (`blob:` or `data:`), is
    video/mp4 or video/webm and at most 4 MB; else it is null, and a second field without `get` gives its still. A clip's id is
    a picture's, which a thread's `clip` plays in place.
- `field.default`: the value given when nothing is found or the text does not convert: a text, a number, `true`,
  `false` or `null`.

## An open source

An open source is read without an account, without a sign-in and without a browser: weather, a news feed. Its
`source.json` says `"kind": "open"`; its operations are reads only, each of which fetches one address and reads values
from what comes back, JSON, an RSS or Atom feed, or the feed a web page names. The engine's fetcher asks for it, as a program of its own without a
browser: https only, GET only, to exactly the package's origins, never into the home network, with no cookies and no
credentials, and with a fixed, honest User-Agent. A person adds a connection of an open source at once, without a sign-in
(it may be given a name), and its reads are switched on, tested and used exactly as an account's.

```json
{
  "id": "weather",
  "name": "Weather",
  "category": "weather",
  "kind": "open",
  "operationOrigins": ["https://api.met.no"],
  "contact": "https://yourcanvas.ai",
  "credit": { "text": "Data from MET Norway", "licence": "https://api.met.no/doc/License" },
  "pacing": { "minIntervalMs": 1000 }
}
```

- `openSource.id`: the source's id, unique in the engine, as for every source.
- `openSource.name`: the service's name as the person knows it; a connection without a name of its own is called this.
  At most 60 characters.
- `openSource.kind`: always `"open"`.
- `openSource.operationOrigins`: the exact https origins the fetcher may ask, redirects included; no subdomains. An
  entry may be a setting of type `url` or `address`, which stands for its origin.
- `openSource.settings`: as `source.settings`: what a person fills in per connection, such as the address of a feed.
  A setting with `"format": "url"` is a whole https origin; one with `"format": "address"` is a whole https address
  (with a path and a query, no `#` part, no user or password), the person's approval of exactly that address. An
  address setting stands only as the whole `fetch` address and as a whole entry of `operationOrigins`, where it admits
  its origin for that connection only.
- `setting.writeOnly`: `true` makes a setting secret: a value that is itself the key, such as a
  calendar's private address. The person gives it once, as any setting; the engine keeps it and puts it only into a
  fetch. It never gives it back: an account's listing names the setting under `secret` without its value, and no log
  line, reason or detail holds it (a redirect is named by its origin only). A secret setting is a whole address
  (`"format": "address"`).
- `openSource.pictureOrigins`: optional: where the source's pictures may come from besides its `operationOrigins`, as
  exact https origins, no subdomains: Wikipedia's thumbnails are on `https://upload.wikimedia.org`. The fetcher takes
  them under its own checks.
- `openSource.contact`: optional: the contact the service asks its callers to give, an https address or a mail
  address. The fetcher's User-Agent is `yourcanvas-connection-engine/<version>`, and with a contact
  `yourcanvas-connection-engine/<version> (<contact>)`.
- `openSource.credit`: optional: what the person must see where the data comes from.
- `credit.text`: the credit line the service asks for, such as "Data from MET Norway". It stays as the service wrote
  it, in every language: a words file has no place for it.
- `credit.licence`: the https address of the data's licence.
- `openSource.category`: as `source.category`: what the service is for.
- `openSource.countries`: as `source.countries`: the countries the service's data is about.
- `openSource.site`: as `source.site`: the site whose icon the source shows.
- `openSource.about`: optional (source format 15): as `source.about`.
- `openSource.via`: optional (source format 15): as `source.via`.
- `openSource.pacing`: how often the engine may ask the service; an answer the cache still holds asks nothing and
  waits for nothing.
- `openPacing.minIntervalMs`: as `pacing.minIntervalMs`, per connection, counted between the starts of two requests to
  the service.
- `openPacing.minRefetchMs`: optional: the least time before the same address is asked again when its answer says
  nothing about how long it is fresh (no `max-age`, `no-cache` or `Expires`), in milliseconds; 900000 (15 minutes)
  unless given. What the service says always wins, also when it says to ask again sooner.

### Its operations

```json
{
  "id": "forecast.now", "title": "The weather now", "description": "…", "effect": "read",
  "sends": "Your coordinates, cut to four decimals, go to MET Norway (api.met.no).",
  "input": { "type": "object", "properties": { "lat": { "type": "number" }, "lon": { "type": "number" } }, "required": ["lat", "lon"] },
  "output": { "type": "object" },
  "steps": [
    { "fetch": "/weatherapi/locationforecast/2.0/compact", "query": { "lat": { "value": "{input.lat}", "decimals": 4 }, "lon": { "value": "{input.lon}", "decimals": 4 } }, "body": "json" },
    { "extract": { "temperature": { "path": "properties.timeseries.0.data.instant.details.air_temperature", "type": "number" } }, "as": "now" }
  ],
  "returns": "now"
}
```

- `openOperation.id`: the operation's id within its source; the file is named `<id>.json`.
- `openOperation.title`: a short title for the person.
- `openOperation.description`: what it does, in plain words; the model reads it, so it stays English.
- `openOperation.input`: a JSON Schema 2020-12 of the input.
- `openOperation.output`: a JSON Schema 2020-12 of the output; the engine checks every result against it.
- `openOperation.returns`: the name (`as`) of its `extract`.
- `openOperation.limit`: for a list, at most this many rows, as `operation.limit`.
- `openOperation.effect`: always `"read"`: an open source has no actions.
- `openOperation.sends`: which input goes to which service, in plain words, for the person to see before and after
  they switch the read on: "Your coordinates, cut to four decimals, go to MET Norway (api.met.no), which keeps them in
  its log with your internet address."
- `openOperation.steps`: a `fetch`, then an `extract`.
- `fetch.fetch`: the address template, as `goto`'s: a relative address resolves against the first of
  `operationOrigins`, a whole-origin setting stands at its start, and a whole-address setting is the whole address.
  Here and in `fetch.query` a template may also name a day: `{days.<n>.<form>}`, today (`n` 0) or up to a week on (`n`
  1 to 7), in the engine's time zone (the person's, as the profiles have it; UTC on a machine that has none), or in
  `fetch.timeZone` when the fetch gives one. Its forms:
  `date` (2026-11-26), `year` (2026), `month` (11) and `day` (26), two digits each, and `start` and `end`, the day's
  first moment and its last millisecond in ISO 8601 in UTC (`2026-11-25T23:00:00.000Z`, `2026-11-26T22:59:59.999Z` in
  Amsterdam). A new day is a new address, so the cache never gives an answer of another day.
- `fetch.timeZone`: optional: the IANA time zone whose days the address names, such as `CET` for a service that counts
  its days in Central European Time (Nord Pool's day-ahead prices), so `{days.1.date}` is the service's tomorrow
  wherever the home is. Only on a fetch that names a day.
- `fetch.query`: query parameters, as `goto.query`, and one more kind: a number of the input cut to decimals.
- `decimals.value`: one input placeholder, `{input.x}`, whose value is a number.
- `decimals.decimals`: the number is cut (not rounded) to at most this many decimals, and written without trailing
  zeros: 52.367891 with 4 is `52.3678`.
- `fetch.body`: `"json"`, `"feed"` for RSS or Atom, `"page"` for a web page that names its feed, or `"ics"` for a calendar (see below). A feed is read by the engine's one feed reader into this JSON,
  which the paths then read: `{"title": …, "link": …, "items": [{"id": …, "title": …, "link": …, "published": …,
  "summary": …, "feed": …, "author": …, "image": …, "comments": …}]}`. Its texts are plain text (markup becomes
  text, scripts and styles go), a link is an http or https address as text or `null`, `published` is ISO 8601 in UTC or `null`; the items
  come newest first when each has a time. Each item's `feed` is the feed's own `title` again, so a list read can give
  it (a read with `limit` has only its list); `author` is the item's author as text or `null` (RSS `author` or
  `dc:creator`, Atom `author` with its `name`); `image` is the address of the item's picture or `null` (Media RSS
  `media:thumbnail` or an image `media:content`, else an image `enclosure`), which a field of type `picture` takes as
  every picture is taken; `comments` is the number of comments the feed states, or `null` (`slash:comments`, Atom
  threading's `thr:total` or the `thr:count` of its replies link). An engine of an earlier version gives the feed
  without these four, so a field that reads one says a `default`. A feed that declares a document type is refused: it
  could define entities or point at other files.
- `"page"`: a web page (HTML) that names its feed, such as a video channel's page whose feed address
  holds an id the person never sees. The fetcher reads the page only until its first `<link>` whose `rel` has
  `alternate` and whose `type` is `application/rss+xml` or `application/atom+xml`, within its first 2 MB, and nothing
  more of it; that link's `href`, made whole against the page, is the feed. The engine then asks for that feed as a
  `"feed"` fetch, under every rule above (it must lie on `operationOrigins`), and the `extract` reads the feed. A page
  that names no feed fails with `not-data`; a feed off the origins with `outside-origins`. The feed a page names is
  kept as an answer that says nothing about how long it is fresh (`minRefetchMs`), whatever the page's own headers say:
  it is the page's link, not its content.
- `"ics"` (source format 11): a calendar in iCalendar (RFC 5545), such as the private address Outlook, Google Calendar
  or iCloud give a calendar, or a school's or a club's. The engine's one calendar reader turns it into this JSON:
  `{"name": …, "events": [{"id": …, "title": …, "start": …, "end": …, "allDay": …, "location": …, "description": …,
  "status": …, "recurring": …, "url": …, "organizer": …, "calendar": …}]}`. `events` are the occurrences that overlap
  today or the 30 days after, in the engine's time zone (the person's), soonest first; a repeating event gives one
  row per occurrence; nothing before today and nothing later. `id` is the event's `UID`, and for an occurrence of a
  repeating event the `UID`, a `/` and its original start (`…/2026-12-08T08:00:00Z`, `…/2026-12-08` for one of whole
  days). `start` and `end` are moments in ISO 8601 in UTC; for an event of whole days dates (`2026-12-08`), `end` the
  last day it covers. `title`, `location` and `description` are plain text (`description` at most 2000 characters),
  `""` when missing; `status` is `confirmed`, `tentative` or `cancelled` (a cancelled occurrence stays in the list);
  `recurring` says it is part of a repeating event; `url` is an http or https address or `null`; `organizer` is the
  organiser's name, else their address, or `null`; `calendar` is the calendar's own name (`X-WR-CALNAME`), the same
  on every row as `name`, or `null`. The reader follows `RRULE` (`FREQ` daily to yearly with `INTERVAL`, `COUNT`,
  `UNTIL`, `BYDAY`, `BYMONTHDAY`, `BYMONTH`, `BYSETPOS` and `WKST`; a rule with any other part gives its first
  occurrence only), `RDATE`, `EXDATE` and an occurrence changed or cancelled by its own `RECURRENCE-ID`, and reads
  times in their `TZID`: an IANA name, else the file's own `VTIMEZONE` (Outlook's `W. Europe Standard Time`); a time
  without a zone, or in a zone it cannot place, is the person's. A calendar's body may be 8 MB. What is no
  iCalendar fails with `not-data`. A day's answer is kept for that day only.
- `openExtract.extract`: each result name with its field, or a list of fields tried in order, the first with a value
  winning; without a `default`, a missing value fails the read.
- `openExtract.as`: the name of the result.
- `openField.path`: where the value is, from the row (at the top, the whole body), by dots: names of properties and
  positions in lists, `properties.timeseries.0.time`. A name may hold a colon, as SDMX-JSON keys its series
  (`dataSets.0.series.0:0:0:0:0`). Without it, the row itself.
- `openField.each`: makes the field a list: one row per entry of the list found there, each read with these fields.
  An object found there is a list too: one row per property, `{"key": …, "value": …}`, in the answer's order (keys that
  are whole numbers first, from low to high). A read's list keeps at most `limit` rows.
- `openField.type`: what the value is read as: `"text"` (without the spaces and line breaks around it), `"number"`,
  `"date"` (ISO 8601 in UTC; a date alone stays a date, also one written without its dashes, `20261123`, as CBS writes a
  day; a number is milliseconds since 1970), `"month"` (a year and a month, `2026-10`, from `2026-10` or from `2026MM10`
  as CBS writes it), `"url"` (made whole against the address the body came from; http and https only), `"picture"` (an
  address read as a url, whose picture the fetcher takes from `operationOrigins` or `pictureOrigins`, as `field.type`
  says), `"markup"` (a text written in HTML, such as a comment of Hacker News, read as plain text: no element
  survives, a link is its text, scripts, styles and pictures go, character references are read, a line break stays one
  and a paragraph's edge is an empty line) or `"host"` (an address read as a url, then only its host name, without a leading
  `www.`: `nos.nl`). Without it, a text, number or boolean as it is.
- `openField.default`: the value given when nothing is found or it does not convert. A list (`each`) may have `[]`, for
  an answer that leaves an empty list out (source format 19).
- `openField.decimals`: with `"type": "number"` only: the number is cut (not rounded) to at most this many decimals,
  as `decimals.decimals`, and stays a number.
- `openField.divide`: with `"type": "number"` only: the number is divided by this before its
  `decimals`, such as a price in cents by 100, or euros per megawatt-hour by 10 for cents per kilowatt-hour. The
  quotient is taken as a person writes it, to 15 significant digits, so 4.6 by 10 cut to two decimals is 0.46. More
  than 0, at most 1000000.

A read of an open source fails with one of a read's reasons, `missing-value` and `outside-origins`, or one of the
fetcher's: `refused-address` (the name leads into a home network or this machine), `moved` (the service sends the
address on to another origin, which the detail names: the person approves that address), `too-many-redirects` (more
than three), `too-large` (more than 2 MB, or 8 MB for a calendar), `too-slow` (more than 15 seconds), `unreachable`, `service-error` (any answer
but 200) and `not-data` (no JSON, no feed or no calendar the reader takes).

## Reads without an account in a source with one

A source with an account may also have reads that need no account, such as a video site's channel
feed beside the subscriptions its account sees: one source, not two. Such a read is an open read in every way (`sends`,
exactly a `fetch` and an `extract`, the fetcher's rules and reasons), in the source's own `operations/`; its first
step being a `fetch` is what makes it one. The fetcher asks the source's `operationOrigins`, https only; the source may
say `contact`, `credit`, `pictureOrigins` and `pacing.minRefetchMs` as an open source does, for these reads only.

- `openField.has`: a value: the field is true when the list at `path` holds it, false when it does not, and has no
  value when there is no list there (then its `default`, so `"default": false` for an answer that leaves an empty list
  out). Came with source format 19.
- `openField.find`: one key and a path from the row: in the list at `path`, the first entry whose key equals the value
  at that path (in an operation Via MCP also `{input.<field>}`), or with `{"has": <value>}` whose key is a list holding
  the value (the first message with a label), with `get`; an empty text found is none, so the next option is read (a
  sender's name, else the address). Came with source format 19.
- `openField.find.has`: a value the entry's list must hold, for a `find` by list membership.
- `openField.get`: with `find`: the field of the entry found, a path in it, read as `type` says.
- A person may add a connection of such a source without signing in: it runs the reads without an account and
  nothing else, as a connection of an open source. Signing in adds an account, which runs every read; its reads
  without an account still go through the fetcher, with no cookie of the account.
- An action's `confirm` names a read in the browser, never one without an account.

## Two versions: Via browser and Via MCP

Came with source format 19. A source whose site has its own MCP server may offer two versions, and a person chooses one
per account: **Via browser**, its operations' `steps` in the account's own browser, and **Via MCP**, its operations'
`mcp`, a call of a tool of the site's server, signed in by the home. One input, one output and one digest per
operation, so a widget or task never cares which version runs it. An operation has `steps` (Via browser), `mcp` (Via MCP, from source format 20 without `steps` or `returns`), or both: one with both runs
in both versions, one without `mcp` is held on an account Via MCP (listed, never run, "Only Via browser"), and one
without `steps` is held on an account Via browser (listed, never run, "Only Via MCP"). Came with source format 20. Reads Via MCP the
gallery judged `read` run without asking; actions ask first, and the account's standing permissions hold as Via
browser. An action's approval Via MCP shows the arguments it sends, as its `args` make them of the input, and what its lookups
will find; a field of the input that Via MCP does not use is not shown as sent.

- `source.versions`: the two versions. The key order is the order shown. Never in a file a person imports.
- `versions.browser`: Via browser, for the person.
- `versions.mcp`: Via MCP, for the person and for the engine.
- `version.about`: what using the version is like, in at most 120 characters, for the person.
- `version.limits`: optional: its limits worth saying, in at most 120 characters, for the person.
- `versions.mcp.about`: as `version.about`.
- `versions.mcp.limits`: as `version.limits`.
- `versions.mcp.needs`: what the person needs, which the app words itself: `sign-in` (signing in is enough) or
  `own-app` (an OAuth app of their own at the site, with its client id and secret).
- `versions.mcp.help`: optional: the site's own https page on making that app, opened in the person's own browser.
- `versions.mcp.url`: the site's own MCP server: https, on the site's registrable domain (by the Public Suffix List),
  else an origin listed in `origins` (a site that serves its APIs from another domain it owns), with no user,
  password, port, query or fragment.
- `versions.mcp.tools`: each tool an operation calls, by its name, judged `read` or `write` by the gallery.
- `versions.mcp.scopes`: optional (only with `versions.mcp.account.claim`): the OAuth scopes the home's sign-in asks for, all that the tools need (never
  fewer tools to ask fewer scopes); without it the server's own list.
- `versions.mcp.authorize`: optional: extra parameters of the sign-in's authorization request, as the provider
  documents them (`authorize`).
- `authorize`: parameters by name, each a text, such as one a provider wants for a refresh token; never one the home
  sets itself (`response_type`, `client_id`, `redirect_uri`, `state`, `scope`, `code_challenge`,
  `code_challenge_method`, `resource`, `nonce`).
- `versions.mcp.account`: how the account is named: the sign-in's verified email, or a read whose answer holds the
  name.
- `versions.mcp.account.tool`: a tool judged `read` whose answer names the signed-in account, called before every call;
  a name that is not the account's refuses the call, an unnamed account takes it.
- `versions.mcp.account.args`: its arguments, an `argsTemplate` with no fields.
- `versions.mcp.account.extract`: as `mcpCall.extract`.
- `versions.mcp.account.path`: where the name is in the answer.
- `versions.mcp.account.claim`: `email`: the home asks for the sign-in's email (`openid email`), takes it only when
  the provider says it is verified, and refuses a sign-in or a call whose email is not the account's name.
- `operation.mcp`: the operation Via MCP.
- `mcpCall.tool`: the tool called, one of `versions.mcp.tools`; or one of two by a field of the input,
  `{"$if": "{input.<field>}", "then": "<tool>", "else": "<tool>"}` (a label added or taken off), both judged alike.
- `toolName`: a tool's name, as the server lists it.
- `mcpCall.tool.$if`: the input's field, exactly `{input.<field>}`, that chooses: true, `then`; anything else, `else`.
- `mcpCall.tool.then`: the tool called when the field is true.
- `mcpCall.tool.else`: the tool called otherwise.
- `mcpCall.args`: its arguments, a JSON template (`argsTemplate`).
- `argsTemplate`: a call's arguments as any JSON: a text that is exactly `{input.<field>}`, `{before.<field>}` or (in a read, source format 20) `{days.<n>.<form>}` (today `0` through `30` days on, as in `fetch`) is
  that value with its type, a text with fields inside is filled as text (`"in:sent {input.query}"`), and
  `{"$split": "<template>"}` is its text split at commas, each entry trimmed, empty ones left out, and
  `{"$if": "<template>", "then": …, "else": …}` is the one or the other as the field is true or not (adding or
  removing a label by one switch). A key or a list's entry whose field has no value is left out. No other key
  starts with `$` (`mcp-version`): those are the approval's marks (`$found`, `$join`, `$literal`). An MCP entry's `call`, `inputAt` and `context` are read into the same
  shape (the engine runs one kind of call).
- `mcpCall.extract`: where the answer lies: `structured` (its `structuredContent`), `text-json` (its first text
  block, as JSON), or `answer`: the whole answer as one object, for any server whatever it sends, with
  `structuredContent` as given, `json` (the first text block parsed, when it is JSON), `text` (every text block joined
  by line breaks), `content` (every block as given: text, image, audio, resource, resource link) and `resources`
  (embedded resources and links: `uri`, `mimeType`, `name`, `text`). An answer marked `isError` fails, with the
  server's words; an empty answer reads as empty text and lists, so a write that answers nothing maps by defaults.
- `mcpCall.map`: the output from the answer, as an open read's `extract` reads a body (`openField`), a
  picture from an address on `pictureOrigins` (as Via browser, in a read, `"default": null`). A list is cut to the
  operation's `limit`.
- `mcpCall.before`: optional: one lookup (`lookupCall`), or up to three run in turn, first, to find what the call
  needs that the input does not hold as the tool wants it: the latest message of a thread to reply to, a label's id by the name the person gave (a `find`
  in its map may match an input field, `{"name": "{input.label}"}`). Its map's fields are what `{before.<field>}`
  names. When it finds no value the run fails with nothing sent. Never a gate: what is sent is still shown whole.
- `lookupCall.tool`: the read tool called, judged `read` in `versions.mcp.tools`.
- `lookupCall.args`: its arguments, an `argsTemplate` that may name what an earlier lookup found.
- `lookupCall.extract`: as `mcpCall.extract`.
- `lookupCall.map`: what it finds, as `mcpCall.map`; its fields are what `{before.<field>}` names after it.
- `mcpCall.more`: a read only: its next pages (`morePages`).
- `morePages`: the engine calls again with the next page's token until the read's limit or no next page, and joins
  the lists (`each`) of the pages; the result says `end: false` when it stopped at the limit with more there.
- `morePages.from`: where the answer names the next page.
- `morePages.arg`: the argument the token goes in for the next call, never one `args` sets.
- `mcpCall.partial`: optional: where the answer says it left something out (a policy, a filter): present and not
  empty makes the read's result `partial: true`.
- `wordsVersion.about`: a version's `about` in the words file's language.
- `wordsVersion.limits`: a version's `limits` in the words file's language.
- `words.versions`: per version, its `about` and `limits` in the file's language.
- `words.versions.browser`: Via browser's words.
- `words.versions.mcp`: Via MCP's words.

## words.&lt;tag&gt;.json

The texts a person reads, in one other language, under the keys of the English files. The tag names the language as
BCP 47 does: a language in small letters, maybe a script, maybe a region in capitals (`nl`, `pt-BR`, `zh-Hant`); never
`en`, which the package itself is. A client asks the listings in a language; the engine gives each text from the words
of the exact tag, else of its shorter forms (`pt-BR`, then `pt`), else the English. The model never asks and reads
English.

```json
{
  "name": "Nieuwsfeeds",
  "settings": { "feed": { "description": "Het adres van de feed (RSS of Atom), zoals de site het geeft." } },
  "operations": { "items.list": { "title": "Het nieuwste", "sends": "De engine vraagt de feed op bij de site zelf …" } }
}
```

Only texts for a person: never an operation's or a field's `description` (the model's), never `credit.text` (as the
service wrote it), never a value of an `enum` (the site's own words). A text may be at most as long as the English
field allows. A words file is outside every digest: a new or changed one switches no read off.

- `words.name`: the source's name. Left out for a brand (Gmail, Reddit), which stays as it is.
- `words.about`: the source's `about`, where the English has one.
- `words.via`: the source's `via`, where the English has one.
- `words.settings`: per setting, by its name in `settings.properties`.
- `wordsSetting.title`: the setting's title, where the English setting has one.
- `wordsSetting.description`: the setting's description, where the English setting has one.
- `words.operations`: per operation, by its id. An operation left out stays English.
- `wordsOperation.title`: the operation's title.
- `wordsOperation.sends`: an open read's `sends`; with the title, never without it.

## An MCP server

A gallery entry may name a service's own MCP server instead of a package: its address, how it shows, and nothing it
runs. It is not a package; a person adds it as one of their MCP servers, by its address, on the app's own
Add-a-server screen, where they sign in or give a key. The tools stay the server's own and start as any MCP server's
do. Came with source format 13, so an engine before it skips the entry.

From source format 16 an entry may hold typed operations: each a read or an action pinned to one tool and, for a tool
that dispatches on a field, to one value of it, with an input and output the gallery wrote and checked against the
server's real answers. An engine lists them under the entry's id for the account whose address is the entry's, as a
package's operations, so widgets and tasks can use them. A typed read runs while its tool is switched on, whatever the
tool's own Ask first; an action waits for the person's approval as any action. An entry with operations is of format 16.

From source format 17 an entry may name the account its tools want in every call (`mcp.context`, Stripe's
`stripe_context` and `livemode`), and an operation may put its input under one argument (`inputAt`, Stripe's
`parameters`). The engine then calls the context's tool first, a read no operation uses, and adds the fields of the one
account it lists to the arguments; a sign-in that holds no account or several fails the call before anything is sent,
with `mcp account unclear`. An entry with either is of format 17.

```text
<entry>/source.json              the server
<entry>/operations/<id>.json     optional (format 16): a typed read or action on one of its tools
<entry>/words.<tag>.json         optional: its texts for a person in another language
<entry>/LICENSE                  MIT
```

- `mcpSource.id`: the entry's id, its folder's name.
- `mcpSource.name`: the service's name, for the person.
- `mcpSource.kind`: `"mcp"`.
- `mcpSource.category`: the group a client lists it under, as a source's.
- `mcpSource.site`: the service's site, for its icon; the server's address lies on its domain.
- `mcpSource.about`: one line on its card: what it connects.
- `mcpSource.costs`: optional: one line on what using it costs the person, when it does. No amounts or dates, which
  change.
- `mcpSource.note`: optional: one line the Add-a-server screen and the server's own screen show, what to know before
  using it.
- `mcpSource.mcp`: the server.
- `mcpSource.mcp.url`: the service's own official address of the server: https, on the site's domain, with no user,
  password, query or fragment, so it can never hold a key.
- `mcpSource.mcp.tools`: optional (format 16): each tool the server lists, by its name, as the gallery judged it in
  review and never as the server says: `"read"`, a tool that only reads, which starts Without asking for the
  assistant, or `"write"`, one that can change something, which starts Ask first. A tool that dispatches on a field
  and can write is `"write"`. A tool the server adds later, which the entry does not name, starts off and Ask first.
  With operations, `tools` names every tool they use, and an action's tool is `"write"`.
- `mcpSource.mcp.context`: optional (format 17): the account every typed call names, for a server whose tools want it in
  each call. Before a typed call the engine calls its tool, takes the one item of the list there and adds its `take`
  fields to the arguments; none or several items fail the call before anything is sent.
- `mcpSource.mcp.context.tool`: the read tool that lists the sign-in's accounts; `tools` judges it `"read"`, and no
  operation calls it.
- `mcpSource.mcp.context.extract`: where the list lies in its answer, as an operation's `extract`.
- `mcpSource.mcp.context.list`: the field of the answer that holds the accounts.
- `mcpSource.mcp.context.take`: the account's fields added to every typed call's arguments, each a text, number or
  boolean, and never a field of an operation's input or `call`.
- `mcpWords.name`: the name in another language; left out for a brand.
- `mcpWords.about`: `about` in another language.
- `mcpWords.costs`: `costs` in another language.
- `mcpWords.note`: `note` in another language.
- `mcpWords.operations`: per typed operation, by its id: its `title` in another language.
- `mcpOperation.id`: the operation's id; the file is `operations/<id>.json`.
- `mcpOperation.title`: a short title, for the person.
- `mcpOperation.description`: what it does, in plain words, for the person and the assistant.
- `mcpOperation.effect`: `"read"`, which the gallery vouches only reads and which runs while its tool is on, or
  `"action"`, which waits for the person's approval.
- `mcpOperation.tool`: the tool's name, as the server lists it.
- `mcpOperation.call`: optional: fixed fields sent with every call, such as `{ "action": "get" }`, merged after the
  input; never one of the input's fields. Under `inputAt` an object of fixed fields merged after the input's own.
- `mcpOperation.inputAt`: optional (format 17): the argument the input goes in as one object, for a tool that takes its
  values under one field (Stripe's `parameters`). The input stays flat, so a widget's `$item` and an approval show its
  fields.
- `mcpOperation.input`: JSON Schema of the input: an object with `additionalProperties: false`.
- `mcpOperation.output`: JSON Schema of the output, in the server's own field names. An answer that does not fit
  fails the read or action; nothing half is passed on.
- `mcpOperation.extract`: where the output lies in the tool's answer: `"text-json"`, the JSON in its first text block,
  or `"structured"`, its `structuredContent`, or (source format 19, with `map` only) `"answer"`, the whole answer as one
  object. An answer marked `isError` fails, with the server's words.
- `mcpOperation.map`: optional (source format 19): the output read from the answer by the one mapper every MCP answer
  goes through, as `mcpCall.map`; without it the answer at `extract` is the output.
- `mcpOperation.more`: optional (source format 19): with `map`, a read's next pages, as `mcpCall.more`.
- `mcpOperation.partial`: optional (source format 19): with `map`, as `mcpCall.partial`.
- `mcpSource.mcp.authorize`: optional (source format 19): extra parameters of the sign-in's authorization request
  (`authorize`).
- `mcpSource.mcp.needs`: optional (source format 20): what the person needs, worded by the app: `sign-in` or `own-app`.
- `mcpSource.mcp.help`: optional (source format 20): the site's own https page on making that app, opened in the person's own browser.
- `mcpSource.mcp.scopes`: optional (source format 20, only with `mcp.account.claim`): the OAuth scopes the home's sign-in asks for; without it the server's own list.
- `mcpSource.mcp.account`: optional (source format 20): how the sign-in checks the account (`versions.mcp.account`).
- `mcpOperation.args`: optional (source format 20): the read's arguments as an `argsTemplate` (may name `{days.<n>.<form>}`); not with `call` or `inputAt`. Came with source format 26 for an action: each input field is sent whole (`{input.<field>}`) or a value is fixed, never a lookup's value, a day, a text around a field, a `$split` or a `$if`, and every field of its input is sent or checked by `readBack`, so the approval shows nothing for nothing.
- `mcpOperation.before`: optional: lookups first, one call of a read tool or up to three in turn, each a `lookupCall`
  whose tool `mcp.tools` judges `"read"` and never the context's. A read's `args` may name what they find as
  `{before.<field>}`; an action's `readBack` checks it. A lookup that fails or finds nothing fails the run, with nothing
  sent. Came with source format 26.
- `mcpOperation.readBack`: optional, an action's only: what the engine checks just before the call, against what the
  person approved. Each value a lookup found must equal the input's, as canonical JSON, so a text matches only exactly;
  else the action fails with `read-back` and nothing is sent. This lets an approval show an item's title beside its id
  for a tool that takes only the id: the title is checked against the real item, never taken as a label. One check
  names a field the call sends, such as `{ "before": "id", "input": "taskId" }`, so the item looked up is the one acted
  on. Came with source format 26.
- `mcpOperation.readBack.before`: a field a lookup's `map` finds.
- `mcpOperation.readBack.input`: the required field of the input it must equal.
- `mcpOperation.sendsOut`: optional, an action's only: its result is seen by or told to others, as a package
  action's `sendsOut`.

## The rules across fields

The engine refuses a package that breaks one of these, naming the rule.

- `first-step-goto`: the first step is a `goto`.
- `one-acting-click`: an action has exactly one acting step, a click or a press (`fill.acts`); a read has none.
- `after-click-only-wait-extract`: after the acting click come only `wait` and `extract`, so never a `reveal`.
- `read-fill-plain`: a read's `fill` has no `press` and no `entries`.
- `receipt-after-click`: an action's receipt (the `extract` it returns) comes after its acting click. An `extract` before
  the click is only for the steps after it, such as the id of the last message before a send (source format 12).
- `confirm-names-list-read`: `confirm.operation` names a list read of the same source, and its pairs name fields of
  that list's rows and of the receipt or the input; with `confirm.absent` only of the input.
- `readback-names-input`: `readBack` names only fields of the input.
- `more-key-in-row`: `more.key` names a field of the row.
- `limit-default`: the `default` of the input field a `limit` placeholder names is a whole number from 1 to 500.
- `every-template-resolves`: every template names a field of the input, a setting, or the result of an earlier
  `extract`; a selector holds only `{input.x}`; `source.json` holds no input.
- `setting-whole-origin`: a whole-origin setting stands only as a whole origin, and only such a setting does.
- `login-url-on-origins`: `login.url`'s origin is an entry of `origins`, not of `loginOrigins` alone:
  the account check after a sign-in loads it.
- `narrow-pattern`: a narrow pattern in `origins` or `loginOrigins` (`https://*.<suffix>`) has a suffix at least two
  labels past its public suffix (by the Public Suffix List in `data/public-suffix.txt`), and no IP address:
  `https://*.cdn.whatsapp.net`, never `https://*.whatsapp.net`, `https://*.example.co.uk` or `https://*.net`.
- `account-open-needs-signed-in`: a source with `accountOpen` has `signedIn` and `account`.
- `signed-in-signal`: a source with an account has `signedIn` or `account`, which every page a run reads is checked
  with (source format 18).
- `account-check-on-origins`: an `accountResponse` origin and the `accountStatus` address lie on `origins`: the
  sign-in check's page receives the one and asks for the other.
- `storage-needs-signed-in`: a source whose `account` reads the page's storage has `signedIn`: a stored value outlives
  the sign-in.
- `account-name-not-secret`: no storage key and no part of a `name` path looks like a secret (`key`, `token`,
  `secret`, `auth`, `pass`, `sig`, `session`, `credential`): an account's name is shown everywhere.
- `returns-names-a-result`: `returns` names an `extract` step.
- `list-fields-on-a-list`: `limit`, `more` and `empty` only on a list read.
- `id-is-file-name`: an operation's file is named after its id.
- `setting-whole-address`: a whole-address setting stands only in an open source, and only as the whole `fetch`
  address or a whole entry of `operationOrigins`.
- `fetch-on-origins`: a whole address written in `fetch` lies on the source's `operationOrigins`.
- `fetch-time-zone`: `fetch.timeZone` is an IANA time zone name (`Europe/Oslo`, `CET`, `UTC`; not an offset such as
  `+01:00`), on a fetch whose address or query names a day.
- `words-tag`: a words file is named `words.<tag>.json` with the tag of a language other than English.
- `words-match-english`: a words file names only an `about`, a `via`, a setting, a text of it, or an operation the
  English has; an operation's words give its title, and with it its `sends` where it has one.
- `picture-in-a-read`: a field of type `picture` stands in a read, not an action or the account check, and says `"default": null`.
- `secret-is-address`: a secret setting (`"writeOnly": true`) is a whole-address setting.
- `mcp-address`: an MCP server's `mcp.url` is a whole https address on its `site`'s domain (that host, or one under it,
  without `www.`), with no user, password, query or fragment.
- `mcp-only-files`: an MCP server's folder holds only `source.json`, its words files, its `LICENSE` and its
  `operations/`.
- `mcp-operation`: a typed operation's input is an object with `additionalProperties: false`, none of its fields is
  one of `call`'s (under `inputAt`, of `call`'s object there), only `call`'s field at `inputAt` is an object, its tool
  is in `mcp.tools`, and an action's tool is `"write"`. A lookup's tool is `"read"`, and no two lookups find the same
  field. An action's `args` send each input field whole (`{input.<field>}`) or a fixed value, never a text around one,
  a `$split` or a `$if`, and every field of its input is sent or checked (`readBack`); a lookup's own arguments check
  nothing. `readBack` stands only on an action, names a field a lookup reads from one path, as it is or as text, with
  no default, `each`, `find`, `has`, `divide` or `decimals`, and a required field of the input; with `args`, each
  lookup a check reads is also checked on a field the call sends, such as the item's id, so the item checked is the
  item acted on.
- `versions-both`: a source with `versions` has an operation with `mcp`, so each version has one; a file a person
  imports has no `versions`.
- `mcp-version`: an operation has `mcp` only in a source with `versions`; its tool is in `versions.mcp.tools`, judged
  `"write"` for an action and `"read"` for a read, a lookup's `"read"`; each argument names only fields the input has
  or a lookup before it finds; only a read has `more`; `map` gives every required field of the output, in lists too, and no field the output
  lacks, and takes no picture.
- `mcp-context`: an entry's `mcp.context.tool` is judged `"read"` and no operation calls it, and none of its `take`
  fields is a field of an operation's input or `call`, or its `inputAt`.
- `imap-source`: an IMAP source's `presets` have unique ids and https `auth.help` pages; an OAuth preset's `authorize`
  and `token` are https addresses with no query, hash or credentials, and its `scopes` are tokens without spaces.
- `imap-operation`: an IMAP operation's file is named after its id, its `effect` matches its `command`, and its `input`
  is an object with `additionalProperties: false`.
- `implements-contract`: a source declaring `implements` provides every operation, input and required output field of
  each named interface in `src/format/interfaces.ts`.

## Source interfaces and IMAP mail (source format 21)

Came with source format 21. A source may declare named interfaces it satisfies (such as `["mail"]`), and a mail source
with `"kind": "imap"` runs IMAP4 (RFC 9051/3501) and SMTP submission (RFC 5321/6409) through the host's binary bridge.

- `source.implements`: named interfaces this signed-in source satisfies (such as `mail`). Came with source format 21.
- `openSource.implements`: named interfaces this open source satisfies. Came with source format 21.
- `mcpSource.implements`: named interfaces this MCP server satisfies. Came with source format 21.
- `imapSource.id`: the source's id. Came with source format 21.
- `imapSource.name`: the source's name, for the person.
- `imapSource.kind`: `"imap"`.
- `imapSource.category`: the group the client lists it under (`mail`).
- `imapSource.site`: optional https site address for the source's icon.
- `imapSource.about`: one sentence on what the source is for.
- `imapSource.via`: a few words on how it reads (`IMAP and SMTP`).
- `imapSource.settings`: JSON Schema 2020-12 of non-secret connection settings (`imapHost`, `imapPort`, `smtpHost`, `smtpPort`, optional `username`, `archiveFolder`, `sentFolder`, `draftsFolder`, `preset`).
- `imapSource.pacing`: default pacing for accounts of this source.
- `imapSource.pacing.minIntervalMs`: shortest time between starts of two runs on one account.
- `imapSource.pacing.actionsPerDay`: maximum actions per 24 hours on one account.
- `imapSource.pacing.minActionIntervalMs`: shortest time between two actions on one account.
- `imapSource.countries`: optional ISO 3166-1 alpha-2 country codes.
- `imapSource.implements`: named interfaces this IMAP source satisfies (`["mail"]`).
- `imapSource.presets`: mail provider presets carried as pure data.
- `mailPreset.id`: unique preset id.
- `mailPreset.name`: provider display name.
- `mailPreset.domains`: mail domains matched for auto-suggestion.
- `mailPreset.imap`: IMAP server endpoint.
- `mailPreset.imap.host`: IMAP hostname.
- `mailPreset.imap.port`: IMAP TLS port (`993`).
- `mailPreset.smtp`: SMTP submission endpoint.
- `mailPreset.smtp.host`: SMTP hostname.
- `mailPreset.smtp.port`: SMTP submission port (`465` implicit TLS or `587` STARTTLS).
- `mailPreset.auth`: authentication metadata for the preset.
- `mailPreset.auth.kind`: `"password"` (password or app password), or `"oauth"` (source format 22).
- `mailPreset.auth.appPassword`: whether the provider requires an app password.
- `mailPreset.auth.help`: https page explaining how to enable IMAP, create an app password or register an own app.
- `mailPreset.auth.authorize`: (`oauth`) the provider's OAuth 2.0 authorization endpoint (RFC 6749), https. Came with
  source format 22.
- `mailPreset.auth.token`: (`oauth`) the provider's token endpoint, https. Came with source format 22.
- `mailPreset.auth.clientId`: (`oauth`) a public client id without a secret, registered for the return address
  `https://yourcanvas.ai/oauth/return`. A person may sign in with their own instead. Came with source format 22.
- `mailPreset.auth.scopes`: (`oauth`) the scopes the sign-in asks for, IMAP and SMTP access and a refresh token. Came
  with source format 22.
- `mailPreset.autoSavesSent`: whether SMTP submission automatically files a copy in Sent.
- `imapOperation.id`: operation id; file is `operations/<id>.json`.
- `imapOperation.title`: short title for the person.
- `imapOperation.description`: plain-words description for the person and assistant.
- `imapOperation.effect`: `"read"` or `"action"`.
- `imapOperation.command`: built-in IMAP/SMTP command (`inbox.list`, `sent.list`, `drafts.list`, `folders.list`, `search.list`, `mail.open`, `mail.send`, `mail.reply`, `mail.archive`, `mail.flag`, `mail.move`, `mail.draft`, `mail.forward`). `mail.draft` and `mail.forward` came with source format 24 (see "Saving a draft and forwarding over IMAP").
- `imapOperation.input`: JSON Schema 2020-12 of the input.
- `imapOperation.output`: JSON Schema 2020-12 of the output.
- `imapOperation.sendsOut`: `true` for actions that send mail out (`mail.send`, `mail.reply`, `mail.forward`).
- `imapOperation.test`: optional test input block for reads.

## Saving a draft and forwarding over IMAP (source format 24)

Came with source format 24: two more built-in commands. A release that reads format 23 skips a source that uses them.

- `mail.draft` keeps a composed plain-text mail (optional `to`, `cc`, `bcc`; `subject`; `text`) in the account's drafts
  folder with IMAP `APPEND` (RFC 9051 §6.3.12, RFC 3501 §6.3.11) and the flags `\Draft` and `\Seen`. The folder is the
  `draftsFolder` setting, else the one marked `\Drafts` (RFC 6154 `SPECIAL-USE`), else the one selectable folder named
  `Drafts` or `Draft` (any case, any parent). It sends nothing out; its approval binds the IMAP server.
- `mail.forward` sends a new mail over SMTP with the person's plain-text note (`text`) first and the original attached
  whole as `message/rfc822` (RFC 2046 §5.2.1). The input names the original by `id` with its `attachedSubject` and
  `attachedFrom`, checked on the server before sending as `mail.reply` checks, and gives `to`, optional `cc` and `bcc`,
  and the `subject` exactly as sent. The new mail has `In-Reply-To` the original's `Message-ID` and `References` its
  references and that id. Its approval binds the SMTP and the IMAP server, as a reply's does.

## Mail providers that sign in with OAuth (source format 22)

Came with source format 22: a preset whose `auth.kind` is `"oauth"`. The home signs in at `auth.authorize` with PKCE
(S256) and the shared return address, takes the code at `auth.token`, and keeps the refresh token sealed beside the
account, never in the engine machine. On IMAP and SMTP it authenticates with SASL `OAUTHBEARER` (RFC 7628) where the
server offers it, else `XOAUTH2`, and refreshes the access token as it runs out. The account's address is the one the
person gives; the first live sign-in on the mail server is what shows the token is that mailbox's. A release that reads
format 21 skips the whole source, so it never offers a preset it cannot sign in to.

## The digest

Each operation has a digest over `source.json` and its own file (`digestOf` in `src/format/load.ts`); the words files
are in no digest. A change to either file makes a read's last test one of another digest, which no longer counts
("not tested yet"), and an action's approval names the digest it was given for. A source's own read keeps its switch
through such a change.

## Test input

A source's page has **Test all**: it tests every read of one account in turn. A read with no required input runs as it
is; one with a required input runs with the input its `test` block gives, and without one it "needs a value". Only the
source's author writes a test block.

- `operation.test`: a read's input for Test all.
- `openOperation.test`: the same, for a read of an open source.
- `test.input`: per input field, a value as it is (`"limit": 5`), or a value another read of this source gives:
  `{ "$from": "inbox.list", "path": "items.0.id" }`. Test all runs the reads that give values first. When that read
  fails, this one is skipped; when the value is not there (an empty inbox), there is nothing to test it with.
- `testFrom.$from`: the read whose output holds the value.
- `testFrom.path`: where the value is in that read's output: names and list positions between dots, such as
  `items.0.id`. Only the output's own fields and a list's positions count.

The test block is part of the read's file, so of its digest: a change to it makes that read's last test one of
another digest ("not tested yet"), and only that read's.

The rules of the test block:

- `test-only-on-a-read`: only a read has a `test`; an action runs only on an approval.
- `test-from-same-source`: `$from` names another read of the same source.
- `test-from-one-deep`: a read others take a value from takes none itself.
- `test-input-fits`: the values as they are fit the read's input.
- `test-covers-required`: every required input field has a value.
- `test-from-bounded`: a field that takes a value from another read has a schema that keeps it small: a text with a
  `pattern` or `maxLength`, a number with both bounds, an `enum`, or a boolean.
