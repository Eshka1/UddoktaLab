"""Run against a local Flask server, exercising mobile UI, offline use and replay."""
import os
import sys
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright
from pypdf import PdfReader
from flask import send_from_directory
from werkzeug.serving import make_server

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "api"))
from index import app


@app.get("/static-demo/")
@app.get("/static-demo/<path:name>")
def static_demo(name="index.html"):
    return send_from_directory(ROOT / "public", name)


def check(browser, playwright, device, output=None):
    context = browser.new_context(**playwright.devices[device])
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    site = "http://127.0.0.1:5127"
    page.goto(site)
    expect(page.locator("#langBtn")).to_have_text("EN")
    page.locator("#langBtn").click()
    expect(page.locator("#langBtn")).to_have_text("বাংলা")
    page.locator("#guestBtn").click()
    expect(page.get_by_role("heading", name="Shathi’s mango pickle business")).to_be_visible()
    expect(page.get_by_text("Aim to sell about 8 units", exact=False)).to_be_visible()
    theme = page.get_by_role("button", name="Toggle dark mode")
    theme.click()
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    theme.click()
    page.evaluate("navigator.serviceWorker.ready")
    page.wait_for_function("navigator.serviceWorker.controller !== null")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")

    page.goto(site + "/plan/export.html")
    expect(page.locator("#pdf")).to_be_visible()
    if output:
        page.pdf(path=str(output / "demo-plan.pdf"), prefer_css_page_size=True)
        assert len(PdfReader(output / "demo-plan.pdf").pages) == 1
        page.screenshot(path=str(output / "plan.png"), full_page=True)

    page.goto(site + "/price/breakeven.html")
    expect(page.locator("#break-results")).to_contain_text("34")
    expect(page.locator("#profit-chart")).to_be_visible()
    if output:
        page.screenshot(path=str(output / "breakeven.png"), full_page=True)
    page.goto(site + "/price/price.html")
    page.evaluate("window.print = () => { window.labelPrinted = true; }")
    page.get_by_role("button", name="Print QR price label").click()
    page.wait_for_function("window.labelPrinted === true")
    assert page.locator(".standalone-price-label img").get_attribute("src").startswith("data:image/")
    page.goto(site + "/price/breakeven.html")
    context.set_offline(True)
    page.reload()
    expect(page.locator("#connection")).to_contain_text("Offline")
    page.locator('input[name="price"]').fill("150")
    expect(page.locator("#break-results")).to_contain_text("50")
    page.get_by_role("button", name="Save", exact=True).click()
    page.wait_for_function("Store.queue().length > 0")

    page.goto(site + "/market/captions.html")
    expect(page.locator('input[name="product"]')).to_have_value("Mango pickle")
    page.locator('select[name="goal"]').select_option("eid")
    page.get_by_role("button", name="Write three captions").click()
    expect(page.locator("#market-results textarea")).to_have_count(3)
    assert "Eid" in page.locator("#market-results textarea").first.input_value()
    if output:
        page.screenshot(path=str(output / "captions.png"), full_page=True)

    page.goto(site + "/grow/learn.html?lesson=photos")
    expect(page.get_by_role("heading", name="Photograph a product")).to_be_visible()
    for question, answer in enumerate((0, 1, 2)):
        page.locator(f'[name="q{question}"][value="{answer}"]').check()
    page.get_by_role("button", name="Check answers").click()
    expect(page.locator("#quiz-score")).to_contain_text("3 of 3")
    context.set_offline(False)
    page.wait_for_function("Store.queue().length === 0")
    token = page.evaluate("API.token()")
    headers = {"Authorization": "Bearer " + token}
    products = context.request.get(site + "/api/products", headers=headers).json()["items"]
    assert products[0]["price"] == 150
    assert context.request.get(site + "/api/lessons/progress", headers=headers).json()["items"][0]["score"] == 3
    page.goto(site + "/grow/sales.html")
    page.get_by_role("button", name="Add sale").click()
    expect(page.get_by_text("Mango pickle", exact=True).last).to_be_visible()
    session = context.new_cdp_session(page)
    session.send("Network.enable")
    session.send("Network.emulateNetworkConditions", {
        "offline": False, "latency": 400, "downloadThroughput": 50_000, "uploadThroughput": 50_000,
    })
    page.goto(site + "/market/guide.html")
    expect(page.get_by_role("button", name="Show five steps")).to_be_visible()
    assert not errors, errors
    context.close()
    print(device + ": passed")


def check_static_fallback(browser):
    page = browser.new_page(viewport={"width": 360, "height": 760})
    page.goto("http://127.0.0.1:5127/static-demo/")
    expect(page.locator("#langBtn")).to_have_text("EN")
    page.locator("#guestBtn").click()
    expect(page.get_by_role("heading", name="শাথীর আমের আচারের ব্যবসা")).to_be_visible()
    assert page.evaluate("API.isOffline()")
    page.goto("http://127.0.0.1:5127/static-demo/price/breakeven.html")
    expect(page.locator("#break-results")).to_contain_text("৩৪")
    page.close()
    print("Static subdirectory and Bangla guest fallback: passed")


if __name__ == "__main__":
    os.environ["SECRET_KEY"] = "local-browser-check"
    os.environ.pop("MONGODB_URI", None)
    output = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    if output:
        output.mkdir(parents=True, exist_ok=True)
    server = make_server("127.0.0.1", 5127, app, threaded=True)
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel=os.getenv("PLAYWRIGHT_CHANNEL", "msedge"))
            try:
                check(browser, playwright, "Moto G4", output)
                check(browser, playwright, "Pixel 5")
                check_static_fallback(browser)
            finally:
                browser.close()
    finally:
        server.shutdown()
