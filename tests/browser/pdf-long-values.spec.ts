import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs';
for(const en of [false,true])test(`PDF long values stay on page ${en?'EN':'UK'}`,async({page})=>{
 await page.goto(en?'en/':'./');await page.locator('#calculator-launch').click();
 await page.locator('#eng-volume').click();await page.locator('#eng-volume').fill('999999999');await page.locator('#eng-volume').press('Tab');
 await page.getByRole('button',{name:en?'Next':'Далі',exact:true}).click();
 for(const [id,value] of [['dryerPrice','999999999'],['fuelPrice','99'],['electricityPrice','10'],['elevatorTariff','999']]){const f=page.locator('#eng-'+id);await f.click();await f.fill(value);await f.press('Tab');}
 await page.getByRole('button',{name:en?'Results':'Результат',exact:true}).click();
 await expect(page.locator('#calculator-result')).toContainText(en?'< 0.01':'< 0,01');
 await page.getByRole('button',{name:en?'Download detailed PDF':'Завантажити розширений PDF',exact:true}).click();
 const name=en?'Agricultural enterprise with a particularly long registered business name for layout verification':'Сільськогосподарське підприємство з особливо довгою офіційною назвою для перевірки розміщення у звіті';
 const acceptedName=name.slice(0,100);
 await page.locator('.engineering-lead-dialog input').first().fill(acceptedName);
 await expect(page.locator('#pdf-name-count')).toHaveText(`${acceptedName.length} / 100 ${en?'characters':'символів'}`);
 await page.locator('.engineering-lead-dialog input').last().fill('very.long.department.address.for.report.layout.verification@example.com');
 const pending=page.waitForEvent('download');await page.getByRole('button',{name:en?'Download file':'Завантажити файл',exact:true}).click();
 const path=test.info().outputPath('long-values.pdf');await (await pending).saveAs(path);
 const task=getDocument({data:new Uint8Array(await readFile(path)),useSystemFonts:true});const pdf=await task.promise;
 try{let text='';const overflow:string[]=[];for(let n=1;n<=pdf.numPages;n++){const p=await pdf.getPage(n);const v=p.getViewport({scale:1});for(const item of (await p.getTextContent()).items){if(!('str' in item))continue;text+=item.str+' ';if(item.str.trim()&&(item.transform[4]<0||item.transform[4]+item.width>v.width+1||item.transform[5]<0||item.transform[5]>v.height))overflow.push(`${n}: ${item.str}`);}}
 expect(text.replace(/\s/g,'')).toContain(acceptedName.replace(/\s/g,''));expect(text).toContain(en?'< 0.01':'< 0,01');expect(overflow).toEqual([]);
 }finally{await task.destroy();}
});
