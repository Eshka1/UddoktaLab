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


def check_new_business(browser):
    site = "http://127.0.0.1:5127"
    page = browser.new_page(viewport={"width": 390, "height": 780})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(site)
    page.locator("#langBtn").click()
    expect(page.locator("#langBtn")).to_have_text("বাংলা")
    page.locator('[data-open="register"]').click()
    page.locator("#phone").fill("০১৮৭৬৫৪৩২১০")
    page.locator("#name").fill("Rina")
    page.locator("#pin").fill("১২৩৪")
    page.locator("#submitBtn").click()
    expect(page.get_by_role("heading", name="Your business dashboard")).to_be_visible()

    page.goto(site + "/plan/idea.html")
    page.locator("#go").click()
    for question in range(1, 9):
        expect(page.locator(".q-count")).to_have_text(f"Question {question} of 8")
        page.locator('[data-a="yes"]').click()
    expect(page.locator(".score")).to_contain_text("100")

    answers = ["Hard to find homemade food", "Families in Rangpur", "Fresh mango pickle", "Homemade in small batches",
               "Facebook and the bazaar", "Jars and ingredients", "Jar sales", "Weekly orders", "Family recipe"]
    page.goto(site + "/plan/builder.html?step=0")
    for index, answer in enumerate(answers):
        field = page.locator("#ans")
        expect(field).to_have_value("")
        field.fill(answer)
        if index == 0:
            page.reload()
            expect(page.locator("#ans")).to_have_value(answer)
        page.locator("#next").click()
    expect(page.locator(".canvas .box")).to_have_count(9)
    assert page.evaluate("Plan.CANVAS.map(key => Plan.get().canvas[key])") == answers

    page.goto(site + "/plan/market.html")
    page.locator("#age").select_option("25_45")
    page.locator("#place").fill("Rangpur")
    page.locator('[data-w="facebook"]').click()
    for name, price in [("Bazaar stall", "150"), ("Town shop", "180")]:
        page.locator("#cn").fill(name)
        page.locator("#cp").fill(price)
        page.locator('#compForm button[type="submit"]').click()
    expect(page.locator("#summary")).to_contain_text("Rangpur")

    page.goto(site + "/plan/costs.html")
    page.locator('[data-type="monthly"]').click()
    page.locator("#cname").fill("Rent and fuel")
    page.locator("#camt").fill("2000")
    page.locator('#f button[type="submit"]').click()
    expect(page.locator(".totals")).to_contain_text("2,000")
    page.route("**/api/ai", lambda route: route.fulfill(json={"fields": {"problem": "Families want homemade food."}}))
    page.goto(site + "/plan/export.html")
    page.locator("#polish").click()
    expect(page.locator(".compare .new")).to_have_text("Families want homemade food.")
    page.locator('[data-keep="new"]').click()
    expect(page.locator(".sheet")).to_contain_text("Families want homemade food.")
    page.unroute("**/api/ai")

    page.goto(site + "/price/cost.html")
    page.locator('input[name="name"]').fill("Mango pickle")
    page.locator('[data-row="0"] input[name="amount"]').fill("110")
    expect(page.locator("#unit-cost")).to_contain_text("110")
    page.get_by_role("button", name="Save", exact=True).click()
    page.goto(site + "/price/price.html")
    expect(page.locator("#price-results")).to_contain_text("170")
    page.get_by_role("button", name="Use this price").click()
    page.goto(site + "/price/breakeven.html")
    expect(page.locator("#break-results")).to_contain_text("34")
    page.goto(site + "/price/compare.html")
    for index, price in enumerate(("150", "180", "200")):
        page.locator(f'[name="sample_{index}"]').fill(price)
    expect(page.locator("#compare-results")).to_contain_text("below the average")

    page.goto(site + "/market/guide.html")
    expect(page.locator('select[name="channel"]')).to_have_value("both")
    page.get_by_role("button", name="Show five steps").click()
    expect(page.locator("#guide-result li")).to_have_count(5)
    page.locator("#save-guide").click()
    page.goto(site + "/market/captions.html")
    page.locator('select[name="goal"]').select_option("eid")
    page.get_by_role("button", name="Write three captions").click()
    expect(page.locator("#market-results textarea")).to_have_count(3)
    assert all("Boishakh" not in field.input_value() for field in page.locator("#market-results textarea").all())
    page.locator('#market-results button[data-action="save"]').first.click()

    page.goto(site + "/market/listing.html")
    page.locator('textarea[name="points"]').fill("Homemade, mustard oil, small batches")
    page.get_by_role("button", name="Write the listing").click()
    result = page.locator("#market-results textarea")
    expect(result).to_be_visible()
    assert 60 <= len(result.input_value().split()) <= 80
    page.goto(site + "/market/planner.html")
    page.locator("#create-week").click()
    page.locator('[data-day="0"] select[name="caption_id"]').select_option(index=1)
    page.locator('[data-day="0"] input[name="done"]').check()
    page.goto(site + "/dashboard.html")
    expect(page.get_by_text("1 of 5 planned posts")).to_be_visible()
    for module in ("Plan", "Price", "Market"):
        expect(page.get_by_role("link", name=f"{module} Complete")).to_be_visible()

    page.route("**/api/assistant", lambda route: route.fulfill(json={"text": "Test a small batch first."}))
    page.goto(site + "/grow/assistant.html")
    page.get_by_role("button", name="Should I sell a smaller jar?").click()
    page.get_by_role("button", name="Ask", exact=True).click()
    answer = page.locator("[data-tip-answer]")
    expect(answer).to_have_value("Test a small batch first.")
    answer.fill("Test six smaller jars.")
    page.get_by_role("button", name="Save tip").click()
    expect(page.get_by_text("Test six smaller jars.").last).to_be_visible()
    page.wait_for_function("Store.queue().length === 0")

    page.route("**/api/sync", lambda route: route.fulfill(status=401, json={"error": "session expired"}))
    page.goto(site + "/price/breakeven.html")
    page.locator('input[name="price"]').fill("180")
    page.get_by_role("button", name="Save", exact=True).click()
    expect(page.locator('[data-open="login"]')).to_be_visible()
    page.unroute("**/api/sync")
    page.locator('[data-open="login"]').click()
    page.locator("#phone").fill("01876543210")
    page.locator("#pin").fill("1234")
    page.locator("#submitBtn").click()
    expect(page.get_by_role("heading", name="Your business dashboard")).to_be_visible()
    page.wait_for_function("Store.queue().length === 0")
    headers = {"Authorization": "Bearer " + page.evaluate("API.token()")}
    products = page.request.get(site + "/api/products", headers=headers).json()["items"]
    assert products[0]["price"] == 180
    assert not errors, errors
    page.close()
    print("New account: all 16 core features exercised in the browser")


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
                check_new_business(browser)
            finally:
                browser.close()
    finally:
        server.shutdown()
