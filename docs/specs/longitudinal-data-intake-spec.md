# EDU-INSIGHT 2.0 — LONGITUDINAL DATA INTAKE & VERIFICATION SPECIFICATION
## Authoritative Acquisition & Matching Protocol for AY 2023–24 Even Examination Register

**Document Identifier:** `EDU-INSIGHT-SPEC-LONGITUDINAL-INTAKE-20261102`  
**Target Target Term:** Academic Year 2023–24 Even Semester (Spring 2024 Examination Session)  
**Target Ingestion Target:** Staging Environment Isolated Data Vault (Zero Live Production Mutation)  
**Status:** Approved Intake Protocol Specification (Phase 1 Deliverable — Ingestion Deferred)  

---

> [!IMPORTANT]
> **GOVERNANCE & PHASE 1 BOUNDARY**  
> This document specifies the rigorous mathematical, procedural, and legal requirements for ingesting and validating the prior university examination register. In accordance with the Phase 1 mandate, **no prior register data is ingested, queried, or modified during Phase 1**.

---

## 1. PURPOSE & SCIENTIFIC IMPERATIVE

EDU-INSIGHT currently monitors 6,228 active undergraduate students whose ingested academic records belong entirely to a single examination term (`AY2024_25_ODD`). 

To conduct scientifically valid, target-leakage-free retrospective backtesting of academic early-warning models, the institution must construct genuine **antecedent-to-consequent transition pairs**:
$$\text{Transition Pair } \mathcal{T}_i = \Big( \mathbf{X}_{i, \text{Even2023\_24}}, Y_{i, \text{Odd2024\_25}} \Big)$$
Where:
- $\mathbf{X}_{i, \text{Even2023\_24}}$ represents the student's authentic academic state at the conclusion of Spring 2024.
- $Y_{i, \text{Odd2024\_25}}$ represents whether the student developed one or more new backlogs in Autumn 2024.

---

## 2. REQUIRED DATA FIELDS & SOURCE FORMAT SPECIFICATION

The incoming register must be provided directly from the MIT-ADT Examination Cell or Digital Evaluation ERP in one of the following formats:
- Microsoft Excel OpenXML Spreadsheet (`.xlsx`)
- RFC 4180 Comma-Separated Values (`.csv`) encoded in UTF-8 without Byte Order Mark (BOM)
- Mandatory cryptographic SHA-256 hash manifest delivered alongside the file.

### 2.1 Authoritative Column Specification

| Column Header | Data Type | Required? | Validation Rule & Constraints |
|---|---|:---:|---|
| `Enrollment Number` / `PRN` | `VARCHAR(32)` | **Mandatory** | Alphanumeric, canonical regex `^ADT[0-9]{2}[A-Z]{3,5}[0-9]{4}$`. |
| `Full Name` | `VARCHAR(128)` | **Mandatory** | Standard uppercase name for identity verification. |
| `Mother's First Name` | `VARCHAR(64)` | **Mandatory** | Used for secondary student identity confirmation. |
| `Date of Birth` | `DATE` | **Mandatory** | ISO 8601 `YYYY-MM-DD` for age & Section 9 minor auditing. |
| `Institute` | `VARCHAR(128)` | **Mandatory** | Must match `1301 - School of Computing`. |
| `Program` | `VARCHAR(128)` | **Mandatory** | Program code and degree title (e.g. `BTCS`, `BTIT`, `BTAIA`). |
| `Semester` | `VARCHAR(32)` | **Mandatory** | Canonical semester identifier (e.g. `BTCSSEM2`, `BTCSSEM4`, `BTCSSEM6`). |
| `Current SGPA` | `DECIMAL(4,2)` | **Mandatory** | Numeric $0.00 \le \text{SGPA} \le 10.00$. |
| `Cumulative CGPA` | `DECIMAL(4,2)` | **Mandatory** | Numeric $0.00 \le \text{CGPA} \le 10.00$. |
| `Credits Registered` | `DECIMAL(5,1)` | **Mandatory** | Numeric $> 0$. |
| `Credits Earned` | `DECIMAL(5,1)` | **Mandatory** | Numeric $\ge 0$. |
| `Active Backlogs Count` | `INTEGER` | **Mandatory** | Non-negative integer count of courses with grade `F`, `AB`, or `NA`. |
| Course Columns (`[CODE]Grade`) | `VARCHAR(8)` | **Mandatory** | Letter grade (`O`, `A+`, `A`, `B+`, `B`, `C`, `P`, `F`, `AB`). |

---

## 3. DETERMINISTIC RECONCILIATION & VALIDATION PIPELINE

Upon receipt, the data intake script will execute a 9-stage automated validation harness inside an isolated staging sandbox:

```mermaid
flowchart TD
    RAW["Raw Source Register<br/>(AY2023_24_EVEN)"] --> CHK["Stage 1: Checksum & Schema Audit"]
    CHK --> PRN_MATCH["Stage 2: Deterministic PRN Matching"]
    PRN_MATCH --> SEM_VAL["Stage 3: Sequential Semester Chronology"]
    SEM_VAL --> LAT_FILTER["Stage 4: Lateral Entry Identification"]
    LAT_FILTER --> DET_FILTER["Stage 5: Detention & Year-Down Handling"]
    DET_FILTER --> BR_FILTER["Stage 6: Branch & Program Transfer Audit"]
    BR_FILTER --> CGPA_RECON["Stage 7: Mathematical Progression Reconciliation"]
    CGPA_RECON --> DUP_AUDIT["Stage 8: Multi-Seat & Duplicate Elimination"]
    DUP_AUDIT --> QUARANTINE{"Stage 9: Quality Gate &<br/>Registrar Sign-Off"}
    QUARANTINE -->|Pass| VAULT[("Verified Transition Pairs<br/>Staging Database Vault")]
    QUARANTINE -->|Fail| QUAR_BUCKET[("Isolated Quarantine Bucket<br/>Manual Registrar Audit")]
```

### 3.1 Stage 1: Checksum & Header Integrity
- Verify SHA-256 hash against the manifest delivered by the Examination Cell.
- Assert that all 12 core metadata columns and subject grade columns exist without header corruption.

### 3.2 Stage 2: Deterministic PRN Matching
- Execute case-insensitive, whitespace-trimmed string matching:
  $$\text{MATCH} = \text{TRIM}(\text{UPPER}(\text{prior\_register.prn})) == \text{TRIM}(\text{UPPER}(\text{current\_database.student\_id}))$$
- Flag any unmatched records in either direction.

### 3.3 Stage 3: Sequential Semester Validation
- Academic progression requires strictly sequential semester increments between Even and Odd terms:
  - Current SY (Semester 3) $\rightarrow$ Expected Prior: Semester 2 ($\Delta = +1$)
  - Current TY (Semester 5) $\rightarrow$ Expected Prior: Semester 4 ($\Delta = +1$)
  - Current LY (Semester 7) $\rightarrow$ Expected Prior: Semester 6 ($\Delta = +1$)
- Any record where $\Delta \ne 1$ is flagged for non-sequential progression review.

### 3.4 Stage 4: Lateral Entry (DSE) Identification
- Direct Second Year (Diploma to Degree) students enter directly in Semester 3.
- All current SY students who do not appear in the AY 2023–24 Even register are verified against the university's DSE admissions register.
- Once confirmed as lateral entries, they are classified as `LATERAL_ENTRY_VALID` and excluded from longitudinal pairing (since their Semesters 1–2 occurred outside MIT-ADT).

### 3.5 Stage 5: Detention & Year-Down Handling
- Students who failed to earn the minimum threshold of credits under MIT-ADT Academic Ordinances (ATKT rules) are detained in their academic year.
- Detained students will show matching semesters (e.g., Semester 3 in both terms) or non-standard progression. They are isolated into a dedicated `ACADEMIC_DETENTION` research cohort.

### 3.6 Stage 6: Branch & Program Transfer Audit
- Identify students who migrated between engineering branches (e.g. from School of Engineering to School of Computing).
- Verify credit transfer equivalence and map prerequisite histories.

### 3.7 Stage 7: Mathematical Progression & Credit Reconciliation
- For every prospective transition pair, verify the cumulative mathematics:
  $$\text{Expected CGPA}_N = \frac{(\text{CGPA}_{N-1} \times \text{Credits}_{N-1}) + (\text{SGPA}_N \times \text{Credits}_N)}{\text{Credits}_{N-1} + \text{Credits}_N}$$
- If $|\text{Actual CGPA}_N - \text{Expected CGPA}_N| > 0.05$, the record is flagged for grade reconciliation review.

### 3.8 Stage 8: Duplicate & Multi-Seat Elimination
- Identify students appearing on multiple examination registers (e.g., regular seat + backlog re-examination seat).
- Consolidate re-examination attempts into authoritative highest-grade outcomes.

### 3.9 Stage 9: Quality Quarantine & Manual Registrar Sign-Off
- Any record with conflicting DOB, mismatched mother's name, unresolvable credit math, or ambiguous progression is moved to `staging/quarantine_intake_records.json`.
- A formal **Intake Discrepancy Manifest** is generated for the University Registrar and Controller of Examinations.
- Only records receiving explicit Registrar verification are promoted to the active research dataset.

---

## 4. SECURITY & PRIVACY CONTROLS DURING INTAKE

1. **Isolation:** Raw intake files reside strictly on an encrypted, access-controlled offline volume.
2. **Zero Production Impact:** The intake pipeline operates entirely against a local SQLite/PostgreSQL staging instance. No production tables are modified.
3. **Automated Tokenization:** Immediately upon verification, direct identifiers (Name, PRN, Email) are stripped and replaced with HMAC-derived research tokens before any model evaluation.

