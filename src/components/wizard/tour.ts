"use client";
import { driver } from "driver.js";
import "driver.js/dist/driver.css";

/** Guided product tour of the account manager wizard. */
export function startWizardTour() {
  const d = driver({
    showProgress: true,
    animate: true,
    allowClose: true,
    steps: [
      { element: "#tour-stepper", popover: { title: "Seven steps", description: "The wizard follows the telecom quote flow: customer, sites, services, commercials, content, review and generate. You select. You never edit a document." } },
      { element: "#tour-step-content", popover: { title: "Select, do not type", description: "Customer fields come from the CRM and are locked. Products, options and terms are dropdowns and toggles. Rule messages appear under the field they concern, with the rule ID." } },
      { element: "#tour-live-quote", popover: { title: "Live quote", description: "Every change is priced instantly from the governed price book PB-2026.4. Required approvals and the preflight count update with each change." } },
      { element: "[data-testid='stopwatch']", popover: { title: "Stopwatch", description: "Active time from Start proposal to the first PDF. It pauses while the proposal waits for an approver." } },
      { element: "[data-testid='step-6']", popover: { title: "Preflight", description: "Checks across eight defect classes, D1 to D8. A PDF cannot be generated while any blocking check fails." } },
    ],
  });
  d.drive();
}
