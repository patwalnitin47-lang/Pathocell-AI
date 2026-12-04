"""
PathoCell AI - Service Health Waiting and Browser Launcher Utility
Probes backend and frontend ports until both are responsive, then launches the browser.
"""

import sys
import time
import urllib.request
import webbrowser


def wait_for_url(url: str, label: str, timeout: int = 35) -> bool:
    start_time = time.time()
    print(f"[*] Waiting for {label} to be ready...", end="", flush=True)
    while time.time() - start_time < timeout:
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "PathoCell-Checker"})
            with urllib.request.urlopen(req, timeout=1.5) as resp:
                if resp.status == 200:
                    print(" [ONLINE]")
                    return True
        except Exception:
            print(".", end="", flush=True)
            time.sleep(1.0)
    print(" [TIMED OUT]")
    return False


def main():
    backend_ready = wait_for_url("http://127.0.0.1:8000/health", "FastAPI Backend (port 8000)")
    frontend_ready = wait_for_url("http://127.0.0.1:5173", "Vite Frontend (port 5173)")

    if backend_ready and frontend_ready:
        print("\n[SUCCESS] PathoCell AI services are ready! Opening default browser...")
        try:
            webbrowser.open("http://127.0.0.1:5173")
        except Exception as e:
            print(f"[NOTE] Please open http://127.0.0.1:5173 in your browser ({e})")
        sys.exit(0)
    else:
        print("\n[WARNING] One or more services did not respond within the timeout window.")
        sys.exit(1)


if __name__ == "__main__":
    main()

