"""Run against a fresh local test server with Playwright installed."""

from playwright.sync_api import sync_playwright
import uuid
import os

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    for width, height in [(1320, 840), (390, 844)]:
        p = b.new_page(viewport=dict(width=width, height=height))
        p.set_default_timeout(5500)
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.on("dialog", lambda dialog: dialog.accept())
        p.goto("http://127.0.0.1:3000")
        p.get_by_text("Create an account").click()
        p.fill("[name=email]", "student" + uuid.uuid4().hex[:4] + "@example.com")
        p.fill("[name=password]", uuid.uuid4().hex)
        p.locator("form button").first.click()
        p.wait_for_selector("text=Start with a PDF")
        p.set_input_files("input[type=file]", "sample.pdf")
        for query in ["When do standard orders ship?", "What is the refund deadline?"]:
            p.fill(".ask input", query)
            p.click(".ask button")
            p.get_by_text(query, exact=True).wait_for()
        p.reload()
        p.wait_for_selector("details")
        p.locator("summary").last.click()
        assert p.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

        p.get_by_text("Read page 2").click()
        assert "30 days" in p.inner_text("mark")
        p.get_by_text("Previous").click()
        p.wait_for_selector("text=Page 1 of 2")
        p.keyboard.press("Escape")
        with p.expect_download() as download:
            p.get_by_text("Export", exact=True).click()
        assert "30 days" in download.value.path().read_text()
        p.get_by_text("Clear chat").click()
        p.wait_for_selector("text=What would you like to find?")
        p.get_by_text("Delete", exact=True).click()
        p.wait_for_selector("text=Start with a PDF")
        p.get_by_text("Sign out").click()
        p.wait_for_selector("text=Welcome back")
        assert not errors, errors
        print(width, "passed")
