import {test,expect} from '@playwright/test';
import {studies} from '../../dist/studies.mjs';
for(const width of [390,1280])test('Study pages at '+width,async({browser})=>{
 test.setTimeout(180000);
 const mobile=width<700;
 const context=await browser.newContext({viewport:{width,height:mobile?844:720},hasTouch:mobile,isMobile:mobile});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
 for(const {path,name} of Object.values(studies)){
  await page.goto(path,{waitUntil:'domcontentloaded'});
  await expect(page.locator('.study-page h1')).toHaveText(name.toLowerCase());
  await expect(page.locator('.study-links,.study-story')).toHaveCount(0);
  await expect(page.locator('.study-page .editorial-content img.expandable-photo').first()).toBeVisible();
  await expect(page.locator('.project-close:visible,#menu-toggle:visible')).toHaveCount(1);
  const issues=await page.evaluate(()=>{
   const bad=[];
   if(document.documentElement.scrollWidth>innerWidth+1)bad.push('page overflow');
   for(const el of document.querySelectorAll('header .brand, .project-close, #menu-toggle, .editorial-heading, .editorial-section, .study-grid img, .study-links, .project-ribbon-track')){
    const b=el.getBoundingClientRect();
    if(b.width&&(b.left< -1||b.right>innerWidth+1))bad.push(el.className);
   }
   return bad;
  });
  expect.soft(issues,path).toEqual([]);
 }
 expect(errors).toEqual([]);
 }finally{await context.close()}
});
