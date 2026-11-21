# Pilot measurement plan

Status: proposal. The pilot laboratory has not signed it. Numbers below are the ones to collect, not results.

Collect the baseline by hand for two weeks before go-live, then compute the same figures from `case_events`.

| Metric | How | Why |
|---|---|---|
| Time from accession to signed report, by priority | Median and 90th percentile | The turnaround the lab already quotes |
| Time sitting in grossing, histology, IHC and reading | Median per station | Where the queue actually waits |
| Share of biopsies signed within two working days | Count | A common laboratory benchmark |
| Ancillary orders still open after two days | Count and marker | The invisible queue |
| Nonconformities per 100 accessions | Reason and sender | The paper-request problem |
| Minutes a coordinator spends asking where a case is | Sample ten lookups a day | The visibility claim |

Rules: team totals by default. A named pathologist's figures only for the coordinator. No patient names in the export. If a metric does not move, report that. A small sample is still reported as a small sample.

Usage analytics, if added later, count screen opens and case numbers. They do not count names or report text.
