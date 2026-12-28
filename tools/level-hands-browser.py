"""Check the meeting view against the command line at desktop and mobile widths."""
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

from browser_site import ROOT, served


with served() as base, sync_playwright() as p, TemporaryDirectory() as tmp:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={'width':1280,'height':840},reduced_motion='reduce')
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))

    def ready():
        page.locator('#result').wait_for(timeout=60000)
        assert 'verified' in page.inner_text('#status')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert page.locator('#legend').evaluate('''el => {
            const card = el.parentElement, css = getComputedStyle(card);
            const width = card.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
            return Math.abs(el.getBoundingClientRect().width - width) <= 1;
        }'''), 'Legend should span the card at every width'
        assert not errors,errors

    page.goto(base + 'experiments.html')
    page.click('a[href="./?view=hands"]')
    ready()
    assert 'view=hands' in page.url
    # The view opens at the first comparison; the shortcut goes to the meeting at Ada.
    assert page.input_value('#progress')=='0' and page.is_disabled('#back')
    page.get_by_role('button',name='At Ada',exact=True).click()
    assert page.input_value('#progress')=='4'
    assert page.inner_text('#headline')=='Two units at Ada'
    assert '1,186' in page.inner_text('#numbers')
    page.click('#forward')
    assert 'Bea' in page.inner_text('#headline') and '#7' in page.inner_text('#headline')
    page.reload()
    ready()
    assert page.input_value('#progress')=='5'
    page.click('#back')
    page.click('#toggle')
    ready()
    assert 'identical hands' in page.inner_text('#headline')
    assert page.locator('#steps').is_hidden()
    page.click('#toggle')
    ready()
    assert page.input_value('#arm')=='spread'
    for level,width in [(202,1280),(4,375)]:
        page.set_viewport_size({'width':width,'height':840})
        page.select_option('#level',str(level))
        ready()
        for arm in ('joint','first','second','blank','three','spread'):
            page.select_option('#arm',arm)
            ready()
            with page.expect_download() as downloaded:
                page.click('#download')
            path=Path(tmp)/'arm.json'
            downloaded.value.save_as(path)
            result=json.loads(path.read_text())
            assert result['arm']==arm and result['level']==level
            if arm=='joint':
                cli = subprocess.check_output(['node','tools/ldc.mjs','hands','--level',str(level)],cwd=ROOT)
                assert result==json.loads(cli)
                assert result['frames'][4]['units']==[0,0]
                assert result['frames'][5]['units']==([5,7] if level==202 else [7,1025])
            elif arm=='blank':
                assert result['payments']==0
            print(level,arm,result['payments'],flush=True)
    page.set_viewport_size({'width':320,'height':750})
    ready()
    assert not errors
    browser.close()
