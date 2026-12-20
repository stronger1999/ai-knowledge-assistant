"""Use only with a disposable database."""

import json, os, uuid
from pathlib import Path
from playwright.sync_api import sync_playwright

base = os.getenv("SARIO_SITE", "http://127.0.0.1:3000")
with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM_PATH"), args=["--no-proxy-server"]
    )
    for width, height in [(1366, 860), (390, 844)]:
        p = b.new_page(viewport=dict(width=width, height=height))
        p.set_default_timeout(7000)
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.on("dialog", lambda dialog: dialog.accept())

        def snap(name):
            assert p.evaluate(
                "document.documentElement.scrollWidth <= window.innerWidth"
            )
            if os.getenv("SNAPS"):
                p.mouse.move(0, 0)
                p.wait_for_timeout(250)
                p.screenshot(path="docs/" + name + ".png")

        p.goto(base)
        p.get_by_text("Create an account").click()
        p.fill("[name=email]", "student" + uuid.uuid4().hex[:6] + "@example.com")
        p.fill("[name=password]", uuid.uuid4().hex)
        p.locator("form button").first.click()
        p.get_by_text("Bring your documents").wait_for()
        p.get_by_text("Open a sample").click()
        p.get_by_text("What would you like to find?").wait_for()
        for q in ["When do standard orders ship?", "What is the refund deadline?"]:
            p.fill(".ask input", q)
            p.click(".ask button")
            p.locator(".question").get_by_text(q, exact=True).or_(
                p.get_by_text(q, exact=True)
            ).first.wait_for()
            p.wait_for_function(
                'document.querySelectorAll("summary").length>='
                + ("2" if "refund" in q else "1")
            )
        p.reload()
        p.wait_for_selector("details")
        p.locator("summary").last.click()
        if width > 700:
            snap("demo")
        else:
            snap("mobile")
        p.locator("details button").last.click()
        assert "30 days" in p.inner_text("mark")
        p.get_by_text("Previous").click()
        p.wait_for_selector("text=Page 1 / 2")
        p.keyboard.press("Escape")
        with p.expect_download() as download:
            p.get_by_text("Export", exact=True).click()
        data = json.loads(download.value.path().read_text())
        assert data["format"] == "sario-evidence-v1" and "SARIO" in data["entries"][0]["sources"][0]["text"]
        assert "30 days" in data["entries"][-1]["answer"]
        assert data["entries"][-1]["sources"][0]["page"] == 2
        if os.getenv("SNAPS"):
            Path("/tmp/sario-export.json").write_text(json.dumps(data))
        p.get_by_text("Clear chat").click()
        p.get_by_text("What would you like to find?").wait_for()
        p.get_by_text("Delete", exact=True).click()
        p.get_by_text("Bring your documents").wait_for()
        p.select_option(".prefs select", "ar")
        p.get_by_text("فتح مثال").click()
        p.get_by_text("ما هي مهلة استرداد المبلغ؟").click()
        p.wait_for_selector("details")
        assert "30" in p.inner_text(".answer")
        p.click(".theme")
        p.locator("summary").first.click()
        if width == 390:
            snap("arabic")
        p.select_option(".prefs select", "fr")
        p.set_input_files(
            "input[type=file]", ["frontend/public/sample-fr.txt", "sample.pdf"]
        )
        p.wait_for_selector("text=Que cherchez-vous ?")
        if width < 700:
            p.click("header .mobile")
        p.click(".global")
        p.fill(".ask input", "remboursement")
        p.click(".ask button")
        p.wait_for_selector(".hit")
        assert "sample-fr.txt" in p.inner_text(".hit")
        p.locator(".hit button").last.click()
        p.wait_for_selector("text=Que cherchez-vous ?")
        if width < 700:
            p.click("header .mobile")
        p.locator(".sidefoot button").click()
        p.wait_for_selector(".login form")
        assert not errors, errors
        print(width, "passed")
