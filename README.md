# MoneyChange MCP

A public, read-only MCP service for finding banknote and coin images, exploring museum records, and checking central-bank reference exchange rates or historical currency conversions.

- MCP endpoint: <https://moneychange.es/mcp>
- Public agent directory: <https://moneychange.es/agents>
- Glama listing: <https://glama.ai/mcp/connectors/io.github.Personaz1/moneychange>

The endpoint accepts JSON-RPC 2.0 over HTTP POST and advertises MCP protocol version `2025-06-18`. No API key is required. Send `Content-Type: application/json`; MCP clients can also send `MCP-Protocol-Version: 2025-06-18`.

## Connect

Use `https://moneychange.es/mcp` as the server URL in an MCP client that supports Streamable HTTP. The endpoint is POST-only for JSON-RPC; a normal browser GET is not the MCP transport.

The nine read-only tools are:

| Tool | Purpose |
| --- | --- |
| `banknotes` | Search banknote designs by currency, value, year, series, or ID. |
| `coins` | Search illustrated historical coins by text, denomination, material, year, or ID. Negative years are BCE. |
| `archive` | Search Smithsonian and ANS records, or the illustrated collection with `set: "photos"`. |
| `exchange_rates` | Read central-bank reference rates; rates are target units per base unit. |
| `historical_rates` | Read dated reference-rate history. Use `currency` and `days`, or a date range. |
| `convert` | Convert a decimal-string amount using a selected reference source and date. |
| `local_exchange` | Read Torrevieja office information and published cash rates, or request an indicative quote. |
| `welcome_pass` | Read the public Torrevieja visitor and new-resident guide. |
| `query` | Combine datasets, including an indicative cash estimate via `datasets: "quote"`. |

Use `tools/list` for the live schemas. Sample requests are in [`examples/requests.json`](examples/requests.json). [`examples/check.mjs`](examples/check.mjs) makes one initialize/list check and a sample call to each of the nine tools.

## Quick start

This standalone call retrieves both image URLs for the Europa series €20 note.

```sh
curl https://moneychange.es/mcp \
  -H 'content-type: application/json' \
  -H 'mcp-protocol-version: 2025-06-18' \
  -H 'accept: application/json, text/event-stream' \
  --data '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"banknotes","arguments":{"currency":"EUR","value":20,"year":2015,"lang":"en","limit":1}}}'
```

The live response's `result.structuredContent.records` contains the record fields. An abbreviated excerpt from a real response looks like this:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "structuredContent": {
      "total": 1,
      "records": [{
        "id": "eur-20-2015",
        "currency": "EUR",
        "value": 20,
        "series": "Europa series",
        "year": 2015,
        "images": {
          "front": "https://moneychange.es/assets/notes/eur-20-front.webp",
          "back": "https://moneychange.es/assets/notes/eur-20-back.webp"
        },
        "rights": {
          "reproductionRules": "https://www.ecb.europa.eu/euro/banknotes/images/html/index.en.html"
        },
        "imageCoverage": "separate"
      }]
    }
  }
}
```

Check the live response for the latest catalogue data.

Here is a compact example of the shape returned by `exchange_rates` (values and dates vary):

```json
{
  "provider": "ecb",
  "frequency": "business-day",
  "source": "European Central Bank reference rates",
  "base": "EUR",
  "kind": "reference",
  "derived": false,
  "unit": "target currency units per 1 EUR",
  "date": "YYYY-MM-DD",
  "rates": { "USD": "<decimal string>" }
}
```

### A catalogue image example

The live `banknotes` result for `eur-20-2015` links to the catalogue's [front image](https://moneychange.es/assets/notes/eur-20-front.webp) and [back image](https://moneychange.es/assets/notes/eur-20-back.webp). These are direct links to the public catalogue files, not copies hosted in this repository. The record cites the [ECB banknote page](https://www.ecb.europa.eu/euro/banknotes/current/denominations/html/index.en.html) as its source and points to the [ECB image reproduction rules](https://www.ecb.europa.eu/euro/banknotes/images/html/index.en.html). Check those rules before reproducing an image.

## Images and source records

Banknote and coin search results include image URLs, source details, pagination, and available rights or coverage metadata. `imageSide: "front"`, `"back"`, or `"both"` asks for inline image content for the first matching record when a local preview is available; the URLs remain in structured content. The archive tool can also return museum metadata without pictures.

Treat every record independently: retain its cited source and follow its `rights` and `imageCoverage` fields before copying, redistributing, or reusing an image. A catalogue image documents a design; it does not authenticate a physical note or establish that a cash desk will accept it. Availability of a linked image is not guaranteed.

## Rates, dates, and formats

`source: "auto"` selects the first source with the requested pair, in this order: ECB, Poland NBP table A, National Bank of Ukraine, then Poland NBP table B (with same-date table A values). Pin a source when reproducibility matters. `nbp_b` offers the widest currency coverage. Returned values carry provider, date, and frequency information; derived cross-rates are marked as derived. Auto priority is not a “latest timestamp” ranking. A missing observation is not filled from another series.

| Source | Published frequency and coverage |
| --- | --- |
| ECB | Working days; historical archive from 1999 where available. [ECB reference rates](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.xml) |
| NBP table A | Working days. [NBP API](https://api.nbp.pl/en.html) |
| NBU | Daily values by effective date. [NBU API description](https://bank.gov.ua/admin_uploads/article/Instr_API_KURS_VAL_Full_eng.pdf) |
| NBP table B | Weekly. [Publication schedule](https://nbp.pl/statystyka-i-sprawozdawczosc/kursy/informacja-o-terminach-publikacji-kursow-walut/) |

Use ISO 4217 three-letter codes for currencies and `YYYY-MM-DD` for dates. The `convert` tool takes `amount` as a decimal string, for example `"100.50"`. For `query` with `datasets: "quote"`, pass `amount` as a JSON number and include `from` and `to` (for example `{"datasets":"quote","amount":100.50,"from":"EUR","to":"USD"}`). This quote uses the local office cash board and is indicative. Other money values returned by the service are decimal strings; indicator values are numbers. Historical NBP/NBU requests allow up to 366 calendar days per call. Results are reference calculations, not a cash offer, reservation, or guaranteed execution price. Published office cash rates are separate from central-bank reference rates.

## Usage

The endpoint is limited to 60 requests per minute per IP. Respect HTTP 429 and its `Retry-After` header; avoid unnecessary parallel calls. The smoke-check script deliberately sends requests one at a time.

```sh
node examples/check.mjs
```

GitHub Actions runs this check on pushes and pull requests. It uses no secrets and sends at most 11 sequential POST requests (initialize, tools/list, and one example call per tool). The checker enforces that limit and does not retry failed requests, so it remains below the service's published per-IP rate limit.
