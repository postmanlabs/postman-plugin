---
name: work-with-soap-services
description: Use when calling, debugging or testing a SOAP service or WSDL, building SOAP envelopes, handling SOAP faults or WS-Security, or moving a ReadyAPI/SoapUI project to Postman. Builds the envelope from the WSDL, gets the SOAP 1.1 or 1.2 headers right, and asserts on the parsed XML, faults included. Use for requests such as "call this SOAP endpoint", "why does this SOAP call return 415" or "convert our SoapUI project".
---

# Work with SOAP and WSDL services

SOAP is XML over HTTP POST. Most failures are the wrong SOAP version headers, a
namespace mismatch in the envelope, or a fault returned with an HTTP 500.

1. **Read the WSDL** for the operation, its input and output messages, the
   namespaces, the endpoint address and the SOAP version of the binding.
2. **Build the envelope** with the correct namespaces and prefixes. The
   server matches on namespace URIs, not on prefixes.
3. **Send the right headers for the version.**
   - SOAP 1.1: `Content-Type: text/xml` and a separate `SOAPAction` header.
   - SOAP 1.2: `Content-Type: application/soap+xml; action="..."` and no
     `SOAPAction` header. Sending `text/xml` to a 1.2 binding returns `415`.
4. **Read faults.** A SOAP fault usually arrives as HTTP `500` with a
   `Fault` element that has a code and a reason. Assert on the fault, not just
   the status.
5. **Parse the XML to assert.** Walk the real envelope path, and use the
   prefixes the server actually sent.
6. **WS-Security** needs the header the policy demands, such as a
   UsernameToken or a signature. Keep the credentials out of the envelope you
   commit; see **postman:handle-auth-and-secrets**.

## With Postman

- `postman request POST <endpoint> -H "Content-Type: text/xml" -H
  "SOAPAction: <action>" -d @envelope.xml` sends a SOAP call. A
  `--script-post-request` script can parse the XML with `xml2js` and assert
  with `pm.test`. Save it as a request when it should be rerun. A SOAP request
  is an HTTP request with a raw XML body, so its file shape is in
  **postman:verify-an-api-change**'s collection file reference.
- `postman collection import` converts a ReadyAPI or SoapUI project `.xml`
  into a collection, with REST, SOAP, auth, assertions and data loops. Groovy
  scripts come out marked for manual translation. The mapping, the Groovy to
  JavaScript translation and the import report are in
  **postman:load-test-an-api**'s ReadyAPI reference.

## Verification

Report the operation, SOAP version, headers sent, the response or fault, and
the assertions that passed. Name WS-Security or WSDL details you assumed.
