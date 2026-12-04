import sqlite3
import os

db_path = os.path.join(os.path.dirname(__file__), "..", "storage", "pathocell.db")
conn = sqlite3.connect(db_path)
c = conn.cursor()

to_del = [r[0] for r in c.execute(
    "SELECT id FROM slides WHERE patient_name IN ('Ishaan', 'Karan Singh') OR patient_id IN ('PAT-39B5FE', 'PAT-CB2F99')"
).fetchall()]

print("Found demo slides to remove:", to_del)
for s_id in to_del:
    c.execute("DELETE FROM hotspots WHERE slide_id = ?", (s_id,))
    c.execute("DELETE FROM audit_logs WHERE slide_id = ?", (s_id,))
    c.execute("DELETE FROM slides WHERE id = ?", (s_id,))

conn.commit()
remaining = c.execute("SELECT id, patient_name, patient_id FROM slides").fetchall()
print("Remaining slides in database:", len(remaining))
for r in remaining:
    print(" -", r)
conn.close()
