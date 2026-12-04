import urllib.request
import json

def get(url):
    req = urllib.request.Request(url)
    with urllib.request.urlopen(req) as resp:
        return resp.status, resp.read()

print("=== 1. Checking Frontend (5173) ===")
status, data = get("http://127.0.0.1:5173/")
print(f"Frontend HTTP {status}, Length: {len(data)} bytes")

print("\n=== 2. Checking Backend Health (8000) ===")
status, data = get("http://127.0.0.1:8000/health")
health = json.loads(data.decode())
print(f"Health HTTP {status}: indicator={health.get('indicator')}, model_loaded={health.get('model_loaded')}, device={health.get('device')}")

print("\n=== 3. Checking Patient Slides List ===")
status, data = get("http://127.0.0.1:8000/api/slides")
slides = json.loads(data.decode())
print(f"Found {len(slides)} patient slides:")
for s in slides:
    print(f" - {s['patient_name']} ({s['patient_id']}) | Risk: {s['risk_level']} | Status: {s['status']} | AI: {s.get('predicted_class_name')} ({s.get('confidence_display')})")

first_slide = slides[0]
slide_id = first_slide['id']

print(f"\n=== 4. Checking Slide Details ({slide_id}) ===")
status, data = get(f"http://127.0.0.1:8000/api/slides/{slide_id}")
details = json.loads(data.decode())
print(f"Summary: {details.get('summary_text')}")
print(f"Hotspots count: {len(details.get('hotspots', []))}")
for h in details.get('hotspots', []):
    print(f"   #{h['rank']} {h['area_label']}: focus={h['relative_focus_pct']}%, center=({h['cx_pct']}%, {h['cy_pct']}%)")

print("\n=== 5. Submitting Doctor Review ===")
req_data = json.dumps({
    "doctor_decision": "Confirmed",
    "doctor_notes": "Concordant with invasive ductal histology. High confidence.",
    "doctor_name": "Dr. Sanket Kumar Tiwari"
}).encode("utf-8")
post_req = urllib.request.Request(
    f"http://127.0.0.1:8000/api/slides/{slide_id}/review",
    data=req_data,
    headers={"Content-Type": "application/json"}
)
with urllib.request.urlopen(post_req) as resp:
    review_resp = json.loads(resp.read().decode())
    print(f"Doctor review saved: status={review_resp['status']}, decision={review_resp['doctor_decision']}, doctor={review_resp['doctor_name']}")

print("\n=== 6. Checking Audit Log ===")
status, data = get("http://127.0.0.1:8000/api/audit-log")
logs = json.loads(data.decode())
print(f"Total audit records: {len(logs)}")
for l in logs[:3]:
    print(f" - [{l['action']}] by {l['user_name']} ({l['user_role']}) at {l['timestamp']}: {l['details']}")

print("\n=== 7. Checking PDF & FHIR Export ===")
status, pdf_data = get(f"http://127.0.0.1:8000/api/slides/{slide_id}/pdf")
print(f"PDF Report HTTP {status}, {len(pdf_data):,} bytes")
status, fhir_data = get(f"http://127.0.0.1:8000/api/slides/{slide_id}/fhir-json")
fhir_doc = json.loads(fhir_data.decode())
print(f"FHIR DiagnosticReport HTTP {status}, resourceType={fhir_doc['resourceType']}, subject={fhir_doc['subject']['display']}")
print("\nALL CLINICAL AND TECHNICAL CHECKS PASSED!")
