#!/usr/bin/env python3
"""Regenerate data/governance-frameworks/*.json.

NIST category and subcategory text is parsed from a saved copy of the official
AIRC "AI RMF Core" page, never retyped:

    python3 scripts/build-framework-catalog.py <saved-airc-core-page.md>

Everything under "recommendations" is FinPilot advice, not framework text.
"""
import json
import re
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "data" / "governance-frameworks"
RETRIEVED = "2026-12-23"


def rec(framework_id, index, refs, title, text):
    return {"id": f"{framework_id}-R{index:02d}", "refs": refs, "title": title, "text": text}


def recommendations(framework_id, rows):
    return [rec(framework_id, i, *row) for i, row in enumerate(rows, 1)]


def write(framework):
    base = {"categories": [], "requirements": [], "recommendations": [], "retrievedOn": RETRIEVED}
    path = OUT / f"{framework['id']}.json"
    path.write_text(json.dumps({**base, **framework}, indent=2, ensure_ascii=False) + "\n")


def nist(source):
    categories, requirements = [], []
    cat = re.compile(r"\|\s*((?:Govern|Map|Measure|Manage) \d+): (.*?)\s*\|")
    sub = re.compile(r"((?:Govern|Map|Measure|Manage) \d+\.\d+): (.*?)\s*\|")
    for line in Path(source).read_text().splitlines():
        if not line.startswith("|"):
            continue
        if m := cat.match(line):
            categories.append({"ref": m[1], "title": m[2]})
        for m in sub.finditer(line):
            requirements.append(
                {"ref": m[1], "categoryRef": m[1].split(".")[0], "text": m[2], "textOrigin": "official"}
            )
    if (len(categories), len(requirements)) != (19, 72):
        sys.exit(f"Expected 19 categories and 72 subcategories, got {len(categories)}/{len(requirements)}")

    write({
        "id": "nist-ai-rmf-1.0",
        "key": "nist-ai-rmf",
        "name": "NIST AI Risk Management Framework",
        "version": "1.0",
        "publisher": "National Institute of Standards and Technology",
        "publishedOn": "2023-01-26",
        "status": "current",
        "sourceUrl": "https://airc.nist.gov/airmf-resources/airmf/5-sec-core/",
        "licenseNote": "U.S. government publication. Category and subcategory text is quoted from the official source. Use is voluntary.",
        "textPolicy": "official_text",
        "aiPromptingAllowed": True,
        "applicability": "Any organisation that designs, develops, deploys or uses AI systems.",
        "categories": categories,
        "requirements": requirements,
        "recommendations": recommendations("nist-ai-rmf-1.0", [
            (["Govern 1"], "AI policy and inventory", "Publish an approved AI policy, keep the AI system inventory current and set a review date for both."),
            (["Govern 2"], "Named accountability", "Name an accountable owner for each AI system and record the training that role needs."),
            (["Govern 3"], "Diverse review panel", "Include risk, legal, business and affected-user views when approving higher-impact systems."),
            (["Govern 4"], "Challenge and incident reporting", "Give staff a simple way to report AI concerns and incidents, and record the response."),
            (["Govern 5"], "External feedback channel", "Collect feedback from users and affected people and track what changed because of it."),
            (["Govern 6"], "Third-party AI due diligence", "Assess AI vendors and models before use and keep a fallback for critical ones."),
            (["Map 1"], "Context statement", "Record purpose, intended users, limits and risk tolerance for each system before build or purchase."),
            (["Map 2"], "System classification", "Record the task type, known limits and how people use and override the output."),
            (["Map 3"], "Benefit, cost and oversight", "Write down expected benefit, cost of errors and the human oversight step."),
            (["Map 4"], "Component risk review", "List third-party data, models and services and the control covering each."),
            (["Map 5"], "Impact assessment", "Estimate likelihood and size of harm to people and the organisation."),
            (["Measure 1"], "Metrics plan", "Choose metrics for the largest risks and note any risk that cannot be measured."),
            (["Measure 2"], "Pre-release evaluation", "Test validity, safety, security, privacy and fairness before release and keep the results as evidence."),
            (["Measure 3"], "Ongoing risk tracking", "Review risks on a schedule and give users a way to report problems and appeal outcomes."),
            (["Measure 4"], "Check the measurements", "Ask domain experts whether the metrics still reflect real performance."),
            (["Manage 1"], "Go or no-go and treatment", "Record the release decision and the response chosen for each high-priority risk."),
            (["Manage 2"], "Override and shutdown", "Assign who can override or switch off a system and rehearse it."),
            (["Manage 3"], "Monitor third parties", "Review vendor and pre-trained model changes as part of regular monitoring."),
            (["Manage 4"], "Monitoring and incident plan", "Keep a post-deployment monitoring, incident and communication plan for each system."),
        ]),
    })


def nist_draft():
    write({
        "id": "nist-si-rmf-2.0-ipd",
        "key": "nist-ai-rmf",
        "name": "NIST Super Intelligence Risk Management Framework (successor to AI RMF)",
        "version": "2.0 Initial Public Draft",
        "publisher": "National Institute of Standards and Technology",
        "publishedOn": "2026-12-09",
        "status": "draft",
        "sourceUrl": "https://www.nist.gov/news-events/news/2026/12/nist-drafts-updated-super-intelligence-risk-management-framework-seeks",
        "licenseNote": "Draft for public comment until 8 February 2027. Listed for awareness only; not loaded.",
        "textPolicy": "metadata_only",
        "aiPromptingAllowed": True,
        "applicability": "Not for adoption until NIST publishes a final version.",
    })


def owasp(version, published, status, url, risks, recs):
    framework_id = f"owasp-llm-top10-{version}"
    write({
        "id": framework_id,
        "key": "owasp-llm-top10",
        "name": "OWASP Top 10 for LLM Applications",
        "version": version,
        "publisher": "OWASP Foundation",
        "publishedOn": published,
        "status": status,
        "sourceUrl": url,
        "licenseNote": "OWASP content is licensed CC BY-SA 4.0. Risk names are OWASP's; the one-line summaries are written by FinPilot.",
        "textPolicy": "titles_and_summaries",
        "aiPromptingAllowed": True,
        "applicability": "AI systems that use a large language model.",
        "requirements": [
            {
                "ref": f"LLM{i:02d}:{version}",
                "title": title,
                **({"text": summary, "textOrigin": "finpilot_summary"} if summary else {}),
            }
            for i, (title, summary) in enumerate(risks, 1)
        ],
        "recommendations": recommendations(framework_id, [
            ([f"LLM{i:02d}:{version}"], title, text) for i, (title, text) in enumerate(recs, 1)
        ]),
    })


def owasp_all():
    owasp(
        "2026", "2026-08-04", "current",
        "https://genai.owasp.org/resource/owasp-genai-llm-top-10-2026/",
        [
            ("Prompt Injection", "Input, including retrieved content or tool output, changes model behaviour in unintended ways."),
            ("Sensitive Information Disclosure", "Confidential or regulated data is exposed through answers, tool calls, logs or other channels."),
            ("Excessive Agency", "The system can call tools or take actions beyond what the task safely needs."),
            ("Supply Chain", "Third-party models, data or platforms are tampered with or otherwise unsafe."),
            ("Data and Model Poisoning", "Manipulated data or model files introduce backdoors, bias or weaknesses."),
            ("Unbounded Consumption", "Uncontrolled use causes outages, high cost or model extraction."),
            ("Misinformation", "Wrong or unsupported output looks credible and is acted upon."),
            ("Hidden Context Exposure", "System instructions or other hidden context can be extracted or inferred."),
            ("Vector and Embedding Weaknesses", "Retrieval and embedding layers can be abused to leak or distort what the model sees."),
            ("Improper Output Handling", "Model output is passed to other systems without enough validation."),
        ],
        [
            ("Contain prompt injection", "Treat all model input as untrusted, limit what the model can reach and test with hostile inputs."),
            ("Protect sensitive data", "Classify data, minimise what enters the context and redact outputs and logs."),
            ("Limit agent permissions", "Give each tool the least privilege and require human approval for consequential actions."),
            ("Verify the supply chain", "Keep a list of models, data and services with source, version and integrity checks."),
            ("Control data sources", "Track data origin, restrict who can change it and test for unexpected behaviour."),
            ("Set usage limits", "Apply rate, size and spend limits with alerts."),
            ("Check important outputs", "Require source checks or human review before output drives a decision."),
            ("Keep secrets out of context", "Put no credentials or security logic in prompts; enforce access rules in code."),
            ("Secure retrieval", "Apply access control to retrieved content and check what is indexed."),
            ("Validate output", "Validate, encode and constrain model output before another system uses it."),
        ],
    )
    owasp(
        "2025", "2024-11-17", "superseded",
        "https://genai.owasp.org/resource/owasp-top-10-for-llm-applications-2025/",
        [(t, None) for t in [
            "Prompt Injection", "Sensitive Information Disclosure", "Supply Chain", "Data and Model Poisoning",
            "Improper Output Handling", "Excessive Agency", "System Prompt Leakage",
            "Vector and Embedding Weaknesses", "Misinformation", "Unbounded Consumption",
        ]],
        [],
    )


def iso():
    write({
        "id": "iso-iec-42001-2023",
        "key": "iso-iec-42001",
        "name": "ISO/IEC 42001 AI management system",
        "version": "2023 (Edition 1)",
        "publisher": "ISO/IEC",
        "publishedOn": "2023-12",
        "status": "current",
        "sourceUrl": "https://www.iso.org/standard/42001",
        "licenseNote": "Copyrighted standard. No clause or control text is included. Buy the standard from ISO for its requirements. ISO's terms bar using its content to prompt AI tools without written permission.",
        "textPolicy": "metadata_only",
        "aiPromptingAllowed": False,
        "applicability": "Organisations of any size that develop, provide or use AI-based products or services.",
        "recommendations": recommendations("iso-iec-42001-2023", [
            ([], "Get a licensed copy", "Buy the standard and have a qualified person map its requirements to your controls."),
            ([], "Set scope and leadership", "Define which AI systems the management system covers and who is accountable."),
            ([], "Set policy and objectives", "Approve an AI policy with measurable objectives and a review date."),
            ([], "Manage risks and impacts", "Run a repeatable AI risk and impact assessment and record treatment decisions."),
            ([], "Plan, do, check, act", "Review results internally on a schedule and track corrective actions."),
        ]),
    })


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    OUT.mkdir(parents=True, exist_ok=True)
    nist(sys.argv[1])
    nist_draft()
    owasp_all()
    iso()
    print(*sorted(p.name for p in OUT.glob("*.json")), sep="\n")
