# Kafka and MQTT request files

These files live in a v3 collection under `postman/collections/`. The layout,
YAML and naming rules, lint, and the auth, body and script shapes shared with
HTTP are in **postman:verify-an-api-change**'s collection file reference.
`postman collection request add` has no Kafka or MQTT type (CLI 1.97.0), so
write these files by hand and lint them.

`$kind` is required. On `kafka-request` it also requires `mode`, and a consumer also requires `topics` and `startPosition`. On `mqtt-request` it is the only required field, so a half-written request can pass lint without being executable. Only `*.request.yaml` files are discovered
as requests; the right fields in a differently named file don't make it
runnable. HTTP settings don't apply to other protocols. `id`, `name`,
`description` and `order` are available on every kind and omitted below.
Structural validity doesn't show that the configured server is reachable.

`postman collection run` executes `kafka-request` files. It skips `mqtt-request` files as unsupported (measured on CLI 1.97.0); they run in the Postman app.

## `mqtt-request`

`url`, `clientId`, `version`, `topics`, `lastWill`, `properties`, `auth`, `messages`,
`examples`, `settings`.

`version` is a **number**, either `4` or `5`, and it sits at the top level rather than
in `settings`. Do not quote it — that is the opposite of `socket.io-request`, whose
`settings.version` is the string `'2'`, `'3'` or `'4'`.

```yaml
topics:
  - name: sensors/+/temp
    qos: 1                 # a number: 0, 1 or 2
    subscribe: true
lastWill:
  topic: status/client
  payload: offline
  type: text
  qos: 0
  retain: true
```

`properties`: `sessionExpiryInterval`, `receiveMaximum`, `maximumPacketSize`,
`requestResponseInformation`, `userProperties`.

`settings`: `cleanSession`, `keepAlive`, `autoReconnect`, `connectionTimeout`,
`strictSSL`.

## `kafka-request`

Requires `$kind` **and** `mode`, `producer` or `consumer`, which selects the legal keys. Common to
both: `url`, `auth`, `settings`, `schema`, `messages`, `scripts`.

- `url` is an **array** of bootstrap servers, not a string.
- `settings`: `secureConnection`, `strictSSL`, `compression` (`gzip`, `lz4`, `none`, `snappy`, `zstd`).
- `messages` is a path to a directory of `kafka-message` files (see [Messages](#messages)).
- `schema` binds records to an API specification or a Schema Registry.

| `mode` | Its keys |
|---|---|
| `producer` | `acknowledgements`: `all`, `leader` or `none` |
| `consumer` | `topics` (**required**): `[{name, disabled, description, schema, partitions, startOffset, endOffset}]`, where a leading `^` in `name` makes it a regex; `startPosition` (**required**): `{type: beginning}`, `{type: end}` or `{type: timestamp, timestamp}`; `stopAfter`: `maxRecords`, `maxDurationMs`, `idleMs`, `endPosition` |

Offsets are decimal **strings**. `scripts` entries have `type` `beforeProduce` or `afterProduce` on a
producer, and `beforeConsume`, `onIncomingMessage` or `afterConsume` on a consumer.

```yaml
$kind: kafka-request
mode: consumer
url:
  - 127.0.0.1:9092
topics:
  - name: orders
startPosition:
  type: beginning
stopAfter:
  maxRecords: 1
  idleMs: 8000
scripts:
  - type: onIncomingMessage
    code: |-
      pm.test('has an id', () => pm.expect(pm.message.value.id).to.exist);
order: 1000
```

Lint (CLI 1.93.1) reports a missing `mode`, a consumer without `topics` or `startPosition`, and a
non-array `url` (`FMT015`). It reports no unknown field and does not check a script's `type`.

Behaviour of `postman collection run` against a local broker (CLI 1.93.1):

- `afterProduce`: `pm.response` is `{topic, partition, offset, key, value, error}`; `offset` is a string.
- `onIncomingMessage`: read `pm.message` (`{topic, partition, offset, timestamp, key, value, headers}`);
  `pm.response` is undefined there.
- `afterConsume`: `pm.response.reason` says why the consume ended (for example `maxRecords`) and
  `pm.response.messages.members` lists the records received.
- A producer request sends **one** message per run, even when its `messages` directory holds several
  files: use one producer request per message.
- With `acknowledgements: none` the reported `offset` is `"-1001"`. An explicit message `timestamp`
  is not applied. A tombstone (no `value`) reaches scripts with `value` undefined.
- Give a consumer `idleMs` of 8000 or more, or it can end before the first record. Use `127.0.0.1`
  for a local broker, because the CLI tries IPv6 first. A fresh topic per run stops a run reading
  older records.

Not verified: `schema` bindings, `auth` and `secureConnection`.

## Messages

A `messages` value is a path to a directory of `*.message.yaml` files. Each kind
has its own required fields.

```yaml
$kind: mqtt-message           # requires content + contentType + topic
topic: sensors/1/temp
content: '21.5'
contentType: text             # text | json | hex | base64
qos: 1
retain: false
```

```yaml
$kind: kafka-message          # requires topic
topic: orders
key:
  contentType: text           # text | json | hex | base64
  content: order-1
value:                        # omit value for a tombstone
  contentType: json
  content: '{"id": 1}'
```

Lint reports a missing `topic` as `FMT016`, and a `key` or `value` that has no `content`
or a `contentType` outside that list. Unlike a `kafka-request`, a `kafka-message` gets
`FMT207` for an unknown field. A message has no `description` field, so a `description`
gets `FMT207` too.

## Examples

Examples live in `.resources/<request-name>.resources/examples/*.example.yaml`, with
`$kind` `mqtt-example`. Kafka requests have no example kind. Every example kind requires `response`. An `*-example` kind is
rejected in a `*.request.yaml`, and a `*-request` kind is rejected in a `*.example.yaml`.
