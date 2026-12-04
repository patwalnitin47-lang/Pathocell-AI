"""
PathoCell AI - Main Application Launcher
Starts FastAPI Backend and Vite React Frontend, waits for readiness,
and automatically opens the web browser. Handles clean shutdown.
"""

import os
import sys
import time
import shutil
import urllib.request
import subprocess
import psutil

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.join(ROOT_DIR, "frontend")


def free_ports(ports=(8000, 5173)):
    """Kills any process currently listening on target ports."""
    try:
        for conn in psutil.net_connections(kind="inet"):
            if conn.laddr and conn.laddr.port in ports and conn.pid:
                try:
                    proc = psutil.Process(conn.pid)
                    print(f"[*] Stopping previous process {proc.name()} (PID {conn.pid}) on port {conn.laddr.port}...")
                    proc.kill()
                    proc.wait(timeout=2)
                except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.TimeoutExpired):
                    pass
    except Exception as e:
        print(f"[!] Note: Port check: {e}")


def wait_for_url(url: str, label: str, timeout: int = 35) -> bool:
    """Polls a URL until it returns HTTP 200."""
    start_time = time.time()
    print(f"[*] Waiting for {label}...", end="", flush=True)
    while time.time() - start_time < timeout:
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "PathoCell-Checker"})
            with urllib.request.urlopen(req, timeout=1.2) as resp:
                if resp.status == 200:
                    print(" [ONLINE]")
                    return True
        except Exception:
            print(".", end="", flush=True)
            time.sleep(0.7)
    print(" [TIMED OUT]")
    return False


def main():
    os.chdir(ROOT_DIR)

    print("=" * 68)
    print("          Starting PathoCell AI (v2.0 MVP)")
    print("       Explainable Cancer Detection from Whole Slide Images")
    print("=" * 68)
    print()

    # 1. Clean up stale ports
    free_ports()

    # 2. Check model weights
    weights_path = os.path.join(ROOT_DIR, "ml", "weights", "model.pt")
    if not os.path.exists(weights_path):
        print("[*] Generating initial model weights...")
        subprocess.run([sys.executable, os.path.join("ml", "weights", "export_init_weights.py")], check=True)

    # 3. Locate npm
    npm_cmd = shutil.which("npm.cmd") or shutil.which("npm") or "npm"

    # 4. Start Backend
    print("[*] Launching FastAPI Backend on http://127.0.0.1:8000 ...")
    backend_proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "backend.app.main:app", "--host", "127.0.0.1", "--port", "8000"],
        cwd=ROOT_DIR
    )

    # 5. Start Frontend
    print("[*] Launching Vite Frontend on http://127.0.0.1:5173 ...")
    frontend_proc = subprocess.Popen(
        [npm_cmd, "run", "dev", "--", "--host", "127.0.0.1", "--port", "5173"],
        cwd=FRONTEND_DIR,
        shell=True
    )

    try:
        # 6. Wait for health checks
        b_ok = wait_for_url("http://127.0.0.1:8000/health", "Backend API (port 8000)")
        f_ok = wait_for_url("http://127.0.0.1:5173", "Frontend UI (port 5173)")

        if b_ok and f_ok:
            print("\n" + "=" * 68)
            print("  [OK] PATHO-CELL AI IS LIVE AND READY!")
            print("  [+] Web Dashboard : http://127.0.0.1:5173")
            print("  [+] API Docs      : http://127.0.0.1:8000/docs")
            print("=" * 68)
            print("\n[*] Opening your browser now...")
            os.system("start http://127.0.0.1:5173")
        else:
            print("\n[!] Servers started, but health response was slow. Opening browser anyway...")
            os.system("start http://127.0.0.1:5173")

        print("\n" + "-" * 68)
        print("  KEEP THIS WINDOW OPEN during your presentation.")
        print("  To STOP the application at any time, press ENTER or Ctrl+C.")
        print("-" * 68)

        input("\nPress ENTER to shut down all services...\n")

    except KeyboardInterrupt:
        print("\nShutdown requested...")
    finally:
        print("[*] Terminating PathoCell AI services...")
        try:
            backend_proc.terminate()
            backend_proc.kill()
        except Exception:
            pass
        try:
            frontend_proc.terminate()
            frontend_proc.kill()
        except Exception:
            pass
        free_ports()
        print("[OK] All services stopped cleanly.")
        time.sleep(1.5)


if __name__ == "__main__":
    main()

