/** Section 4 of the brief: proposed definitions, to be confirmed with Kalaam Telecom. Shown on /scope and /analytics. */
export const DEFINITIONS = {
  flow: {
    title: "Industry-standard flow: configure, price, quote",
    points: [
      "Opportunity: start from a CRM opportunity or a customer request through assisted intake.",
      "Customer: legal and billing data pulled from the CRM and locked.",
      "Sites and feasibility: each address checked for on-net or off-net coverage and standard lead time.",
      "Configure: services and options per site, with live validation of prerequisites and invalid combinations.",
      "Price: term, discount and waivers. The price book and rules calculate everything.",
      "Content: approved text variants selected automatically, plus one limited customer note.",
      "Review and preflight: automated checks across all defect classes.",
      "Approve: routed automatically by the approval matrix, only when a rule requires it.",
      "Generate: PDF in English, Arabic or both. Version sealed with a fingerprint.",
      "Send and close: mark as sent, record customer acceptance or loss.",
    ],
  },
  c1: {
    title: "Under 2 minutes",
    points: [
      "The clock starts on Start proposal (or Use these details in assisted intake).",
      "The clock stops when the first PDF of that version is ready to download.",
      "The clock pauses while the proposal waits for an approver. Approval wait is measured separately as approval turnaround.",
      "The target applies to standard proposals: catalog products, customer in the CRM, no non-standard terms.",
      "Active seconds, paused seconds and the result are stored per version.",
    ],
  },
  c3: {
    title: "What counts as an error (95% error-free)",
    points: [
      "D1 Customer data: legal name, CR, VAT, address or billing entity differs from the system of record.",
      "D2 Price: a unit price differs from the active price book.",
      "D3 Arithmetic and tax: a total, discount, VAT or term value is wrong, or currency or decimals are wrong.",
      "D4 Configuration: an invalid combination, missing prerequisite, or option on an ineligible product.",
      "D5 Authorization: a discount, waiver or term issued without the approval the matrix requires.",
      "D6 Legal content: an outdated clause or SLA annex, or unapproved commitment language.",
      "D7 Brand and format: anything not produced by the current locked template.",
      "D8 Completeness and validity: missing section, contact, signature block, or an expired validity date.",
      "Target: at least 95% of proposals sampled in a month have zero defects. A PDF cannot be generated while any blocking check fails.",
    ],
  },
  c2: {
    title: "100% consistency in formatting and branding",
    points: [
      "Every customer-facing PDF is rendered by the same locked master template version.",
      "The only free text is one customer note of up to 600 characters, in a fixed box, checked for commitment language.",
      "Each PDF prints the template version and a SHA-256 document fingerprint, so any document can be traced and reproduced.",
      "Measured as the share of issued proposals rendered by the current template version with no manual edits. Target 100%.",
    ],
  },
  c4: {
    title: "Concerned departments and acceptance",
    points: [
      "Nine departments each own part of the tool and sign off an acceptance checklist in user acceptance testing.",
      "100% acceptance means all nine have signed off.",
    ],
  },
  c5: {
    title: "Quote-to-close",
    points: [
      "Quote-to-close days = date the customer accepted minus the date the first version was sent.",
      "Also tracked: proposal turnaround (opportunity at Proposal stage to first version sent) and approval turnaround.",
      "The baseline is measured from Kalaam Telecom's CRM before go-live. Until then it shows as To be measured with Kalaam Telecom.",
    ],
  },
  standard: {
    title: "What standard product means",
    points: [
      "Every line is in the catalog, priced from the active price book, uses the standard clause library and stays inside the discount matrix.",
      "Anything else (discount above 20%, products not in the catalog, clause deviations) is routed to the Bid Desk and shown as: Non-standard deal. Route to Bid Desk.",
    ],
  },
} as const;
export type DefinitionKey = keyof typeof DEFINITIONS;
