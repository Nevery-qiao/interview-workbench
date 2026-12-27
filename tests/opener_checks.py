"""Shared browser assertions for the two editions. Keep the OS clipboard untouched."""

from playwright.sync_api import expect


def conversations(page):
    expect(page.locator(".conversation")).to_have_count(2)
    expect(page.locator("#root input,#root textarea")).to_have_count(0)
    for key in ("experience", "interview"):
        button = page.locator(f".{key} [data-act=copyOpener]")
        expect(button).to_be_in_viewport(ratio=1)
        text = page.locator(f".{key} .message").inner_text()
        assert "面试手记" in text
        assert "项目" in text if key == "experience" else "JD" in text
        assert "http" not in text and "{" not in text


def copy_openers(page):
    # Exercise the browser permission-denied path without replacing a real clipboard.
    page.evaluate("""() => Object.defineProperty(navigator,'clipboard',{configurable:true,
        value:{writeText:async () => {throw new Error('blocked')}}})""")
    first = page.locator(".experience")
    first.locator('[data-act="copyOpener"]').click()
    expect(first.locator(".copy-note")).to_contain_text("已选中")
    assert page.evaluate("getSelection().toString()") == first.locator(".message").inner_text()
    page.evaluate("""() => Object.defineProperty(navigator,'clipboard',{configurable:true,
        value:{writeText:async text=>{window.copied=text}}})""")
    for key in ("experience", "interview"):
        target = page.locator("." + key)
        target.locator('[data-act="copyOpener"]').click()
        expect(target.locator(".copy-note")).to_contain_text("粘贴")
        assert page.evaluate("window.copied") == target.locator(".message").inner_text()
    assert not page.locator("dialog").is_visible()
    page.locator('nav [data-act="interviews"]').click()
    expect(page.locator("dialog .message")).to_contain_text("JD")
    expect(page.locator("dialog textarea")).to_have_count(0)
    page.locator('dialog [data-act="close"]').click()
    page.locator('nav [data-act="library"]').click()
    expect(page.locator(".blank-library .message")).to_contain_text("梳理")
    expect(page.locator("#toast")).not_to_contain_text("null")
    page.locator('nav [data-act="start"]').click()
    conversations(page)
