# MoneyChange MCP

MoneyChange provides nine read-only tools for banknote and coin catalogues, museum records, central-bank reference rates, Torrevieja cash-office information, and visitor guidance.

- MCP endpoint: <https://moneychange.es/mcp>
- Public agent directory: <https://moneychange.es/agents>
- Glama listing: <https://glama.ai/mcp/connectors/io.github.Personaz1/moneychange>

The endpoint uses JSON-RPC 2.0 over HTTP POST and advertises MCP protocol `2025-06-18`. No API key is required. Send `Content-Type: application/json`; MCP clients should also send `MCP-Protocol-Version: 2025-06-18`. Use `initialize` and `tools/list` to discover the live server version and schemas.

## Connect and choose a tool

In an MCP client that supports Streamable HTTP, add `https://moneychange.es/mcp` as the server URL. `/mcp` is POST-only for JSON-RPC calls; a regular browser GET displays the public documentation page.

| If you need… | Call | Useful inputs |
| --- | --- | --- |
| Banknote designs and image links | `banknotes` | `currency`, `value`, `year`, `series`, `id`; `imageSide` for an inline preview |
| Illustrated historical coins | `coins` | `q`, `denomination`, `material`, `year`, `id`; negative years are BCE |
| Smithsonian or ANS records, or illustrated collection records | `archive` | `set: "coin"`, `"ans"`, or `"photos"`; `q` and `imageSide` |
| Current central-bank reference rates | `exchange_rates` | `source`, `base`, optional `currency` and `date` |
| Historical central-bank rates | `historical_rates` | required `currency`; `days` or `startDate`/`endDate`, plus `source` and `base` |
| A dated reference conversion | `convert` | required `amount` as a decimal string, `from`, and `to`; optional `source` and `date` |
| Torrevieja offices, published cash rates, or an indicative cash quote | `local_exchange` | `office` or `currency`; for a quote use a decimal string for `amount`, `from`, and `to` together |
| Visitor and new-resident guide | `welcome_pass` | `lang`: `en`, `es`, `pl`, or `ru` |
| Several public datasets in one response, including a cash estimate | `query` | comma-separated `datasets`; for `quote`, numeric `amount`, currency codes `from` and `to`, optional `office` |

These are the existing public tool names. For exact argument types, limits, and optional fields, use the live `tools/list` schemas. Sample requests for all nine tools are in [`examples/requests.json`](examples/requests.json).

## Runnable examples

This call finds the Europa series €20 banknote. `imageSide: "both"` asks for inline image content for the first match when local previews are available. The URLs remain in the returned record.

```sh
curl https://moneychange.es/mcp \
  -H 'content-type: application/json' \
  -H 'mcp-protocol-version: 2025-06-18' \
  -H 'accept: application/json, text/event-stream' \
  --data '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"banknotes","arguments":{"currency":"EUR","value":20,"year":2015,"lang":"en","limit":1,"imageSide":"both"}}}'
```

For `banknotes`, `coins`, `archive`, and the reference-rate tools, inspect `result.structuredContent` when present. The banknote result includes `records`; each record may include image URLs, source and rights fields, and coverage information. For `query`, inspect the JSON payload in `result.content[0].text` instead; it returns dataset blocks and may include an `errors` array.

To request an indicative office cash estimate, use `query` with `datasets: "quote"`. Here, `amount` is a JSON number (unlike the decimal-string `amount` accepted by `convert`):

```sh
curl https://moneychange.es/mcp \
  -H 'content-type: application/json' \
  -H 'mcp-protocol-version: 2025-06-18' \
  -H 'accept: application/json, text/event-stream' \
  --data '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"query","arguments":{"datasets":"quote","amount":100.50,"from":"EUR","to":"USD","office":"concepcion"}}}'
```

## Results and limitations

- Tool-level input or data errors are returned as `result.isError: true` with an explanation in `result.content`. JSON-RPC errors use the top-level `error` field. A rate-limit response is HTTP 429; honor `Retry-After` before trying again.
- Catalogue images are links to public files, not proof that a physical note is genuine or accepted by an office. Inline previews are limited to the first match and may be unavailable. Follow each record's source, `rights`, and `imageCoverage` fields before reuse.
- Reference rates are not office cash rates. Rates are target currency units per one base unit. `source: "auto"` tries ECB, Poland NBP table A, NBU, then weekly Poland NBP table B with same-date table A values; this is source priority, not a newest-timestamp ranking. Missing observations are not filled from another series. Pin `source` when reproducibility matters.
- Historical NBP/NBU requests cover at most 366 calendar days per call; ECB history is available from 1999 where published. Use ISO 4217 three-letter currency codes and `YYYY-MM-DD` dates. `convert` uses a non-negative decimal string such as `"100.50"`.
- `local_exchange` only describes MoneyChange's Torrevieja offices. A quote is indicative: it does not reserve cash or fix a rate. Reservations and rate fixing require staff confirmation via WhatsApp. Acceptance of a specific banknote is decided at the counter.

## Privacy and troubleshooting

The [privacy policy](https://moneychange.es/privacy-policy) describes aggregate MCP usage statistics and temporary IP-based rate limiting. Keep personal details out of searches.

If a reference lookup returns `rate_unavailable`, check the currency pair and publication date. For `invalid_range`, shorten the window. For `source_unavailable`, retry later. When a batch returns partial data, check its `errors` before using the results.

## Check the live service

Run the smoke check with Node.js:

```sh
node examples/check.mjs
```

It initializes the server, lists tools, then makes one sequential call to each of the nine public tools (11 POST requests total). It sends `x-moneychange-monitor: 1` so these diagnostic requests are marked as monitoring traffic, and it does not retry failures. The endpoint limits requests to 60 per minute per IP; avoid unnecessary parallel calls and honor HTTP 429 responses.
