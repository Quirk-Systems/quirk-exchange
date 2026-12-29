"""Optional offline check with Python Playwright and Chromium."""
import json
import os
from pathlib import Path

from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright


def exercise(page, width, dest):
    page.set_viewport_size({"width": width, "height": 880})
    page.goto(Path(__file__).with_name("Exchange.html").resolve().as_uri())
    def fits():
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    assert page.locator(".card").count() == 22
    fits()
    page.select_option("#status", "reference")
    assert page.locator(".card").count() == 12
    page.select_option("#status", "available")
    assert page.locator(".card").count() == 10
    page.fill("#q", "line lock")
    page.locator(".card").filter(has_text="quirk-line-lock").first.click()
    assert page.locator("#current").inner_text() == "quirk-line-lock"
    assert "quirk_revision_card" in page.locator("#panel").inner_text()
    page.select_option("#panel select", "0.1.0")
    assert "quirk_revision_card" not in page.locator("#panel").inner_text()
    assert "node quirk.mjs install quirk-line-lock@0.1.0" in page.locator("#panel").inner_text()
    page.select_option("#runner", "quirk")
    assert page.locator(".command.primary code").inner_text() == "quirk install quirk-line-lock@0.1.0"
    fits()
    with page.expect_download() as download:
        page.locator(".download").click()
    download.value.save_as(dest)
    payload=json.loads(dest.read_text())
    entries=json.loads(Path(__file__).with_name("registry.json").read_text())["releases"]
    assert payload in entries and payload["manifest"]["version"] == "0.1.0"
    if width <= 790:
        page.click("#back")
        assert page.locator("#rows").is_visible()
    page.click("#create")
    page.fill("#name", "../test")
    assert not page.locator("#instructions code").count()
    for reserved in ("quirk-line-lock", "quirk-applause-gate"):
        page.fill("#name", reserved)
        assert not page.locator("#instructions code").count()
        assert page.locator("#name").get_attribute("aria-invalid") == "true"
        assert "appears in the catalog" in page.locator("#namehint").inner_text()
    page.fill("#name", "example-creator")
    assert page.locator("#name").get_attribute("aria-invalid") == "false"
    assert "quirk run example_creator_note --example" in page.locator("#instructions").inner_text()
    fits()
    print(f"{width}px • discovery, version selection, command switch, download, creator validation and bounds passed")


with sync_playwright() as p, TemporaryDirectory() as work:
    browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    errors=[]
    for width in (1440, 820, 390, 320):
        page=browser.new_page(offline=True)
        page.set_default_timeout(4000)
        page.on("pageerror",lambda e: errors.append(str(e)))
        exercise(page,width,Path(work)/f"{width}.json")
        page.close()
    browser.close()
    assert not errors, errors
