// Standalone preview smoke test; no global Playwright config change.
import {chromium,expect} from "@playwright/test";
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"]});
try{
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  let apiCalls=0;
  await page.route("https://api.open5e.com/**",route=>{apiCalls++;return route.abort();});
  await page.goto(process.env.RULES_PREVIEW_URL??"http://127.0.0.1:5194/src/features/rules/preview.html");
  await expect(page.getByRole("heading",{name:"Grimório"})).toBeVisible();
  await page.getByLabel("Buscar magia").fill("fire bolt");
  await expect(page.getByRole("heading",{name:"Raio de Fogo"})).toBeVisible();
  await page.getByLabel("Nível",{exact:true}).selectOption("1");
  await expect(page.getByText("Nenhuma magia encontrada.")).toBeVisible();
  await page.getByRole("button",{name:"Limpar filtros"}).click();
  await page.getByRole("button",{name:"+ Nova magia"}).click();
  await page.getByLabel("Nome",{exact:true}).fill("Chama do Teste");
  await page.getByLabel("Descrição",{exact:true}).fill("Descrição original de fumaça dourada.");
  await page.getByLabel("Forma",{exact:true}).selectOption("burst");
  await page.getByRole("button",{name:"Salvar magia"}).click();
  await expect(page.getByRole("heading",{name:"Chama do Teste"})).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Magia salva neste navegador.");
  await page.reload();
  await page.getByLabel("Origem",{exact:true}).selectOption("homebrew");
  await expect(page.getByRole("heading",{name:"Chama do Teste"})).toBeVisible();
  await page.getByRole("button",{name:"Editar",exact:true}).click();
  await page.getByLabel("Nome",{exact:true}).fill("Chama revisada");
  await page.getByRole("button",{name:"Salvar magia"}).click();
  await expect(page.getByRole("heading",{name:"Chama revisada"})).toBeVisible();
  await expect(page.getByText("1 magia(s)")).toBeVisible();
  if(apiCalls!==0) throw Error("unexpected automatic external request");
  await page.getByRole("button",{name:"Atualizar SRD 5.1"}).click();
  await expect(page.getByRole("status")).toContainText("Não foi possível atualizar.");
  await expect(page.getByRole("heading",{name:"Chama revisada"})).toBeVisible();
  if(apiCalls!==1) throw Error("expected one external request after manual refresh");
  if(errors.length)throw Error(errors.join("; "));
  await page.screenshot({path:process.env.RULES_SCREENSHOT??"/tmp/gnobos-rules-preview.png"});
  console.log("RULES preview: search/filter, local creation/edit persistence, explicit refresh fallback passed.");
}finally{await browser.close();}
