---
name: produce-and-consume-kafka-and-mqtt
description: Use when producing, consuming, inspecting or testing messages on Kafka topics or MQTT brokers, debugging an event-driven flow (a message never arrives, arrives twice or out of order, or has the wrong shape), or checking what a service publishes. Reads from a known position with clear stop conditions, checks message keys, headers and schemas, and treats delivery guarantees as something to test. Use for requests such as "publish a test order event", "what is on this topic" or "is my service emitting the right MQTT messages".
---

# Produce, consume and inspect Kafka and MQTT messages

Event systems fail quietly. A consumer that reads from the wrong position, or
stops too early, sees nothing and reports success.

1. **Know the contract:** topic, key, headers and the value's schema (an
   AsyncAPI spec, a Schema Registry subject, or the producer's code). Check
   messages against it.
2. **Consume from a known position.** For Kafka, pick beginning, end or a
   timestamp, and a consumer group that won't steal messages from a real
   consumer. For MQTT, pick the topic filter, the QoS and whether retained
   messages count.
3. **Always set a stop condition:** a number of messages, an idle timeout or a
   deadline. Give the idle timeout enough time for the first message.
4. **Use a fresh topic or a unique key per test run,** so you don't read an
   earlier run's messages.
5. **Test the guarantees you rely on.** Ordering exists only within a Kafka
   partition, so check the key routes there. At-least-once delivery means
   duplicates, so check the consumer is idempotent. Test what happens to a
   message that can't be processed.
6. **Use a local broker** for tests that write, never a shared production
   topic.

## With Postman

- **Kafka.** A saved `kafka-request` file is a producer or a consumer with
  topics, a start position, stop conditions and scripts.
  `postman collection run` executes it: an after-produce script reads the
  offset, and an on-message script asserts on each record with `pm.test`. One
  producer request sends one message per run. Use `127.0.0.1` for a local
  broker. The fields and verified behavior of both kinds are in
  [reference/kafka-and-mqtt-request-files.md](reference/kafka-and-mqtt-request-files.md).
- `postman spec generate collection <asyncapi-spec>` turns a Kafka AsyncAPI
  spec into a collection.
- **MQTT.** A saved `mqtt-request` file describes topics, QoS and messages for
  the Postman app. The CLI's `collection run` skips MQTT requests as
  unsupported (measured on CLI 1.97.0), so test MQTT from the terminal with
  the broker's own clients, such as `mosquitto_pub` and `mosquitto_sub`, or a
  short script.

## Verification

Report the broker, topic, start position, stop condition and the messages
seen, with keys and offsets. List the guarantees you tested. "No messages" is
a result only when the consumer was positioned where messages should be.
