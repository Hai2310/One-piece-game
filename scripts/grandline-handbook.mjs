import {MOBA_ITEMS_CATALOG} from '../shared/combatConstants';
import {signatureDifficulty,signatureGuide} from '../shared/heroSignatures';
import {itemEffects} from '../shared/itemEffects';
import {dropGuide} from '../shared/ultimateDrops';
import {passiveGuide} from '../shared/ultimatePassives';
import {levelName,stepGuide,ultimateLevel} from '../shared/ultimateSteps';
import {getCharactersData} from '../src/game/specsLoader';
import {getActiveFormSkills,getSkillRageCost,getMobaSkillRageCost} from '../src/game/combatRules';
import {ultimateSpec,usesRageForSkills} from '../shared/ultimateTargeting';
import {skillGuide,ultimateGuide} from '../src/game/skillGuide';
import {HERO_CHAINS} from '../shared/mouseCombos';
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;');
let count=0,hard=0;
const list=getCharactersData().characters.map(h=>{
 const forms=h.forms.map((form,i)=>(form.subModes??['boundman']).map(sub=>{
   const skills=getActiveFormSkills(form,sub);
   const s=ultimateSpec(h.id,i,sub==='snakeman');
   const {geometry,timing,effect}=ultimateGuide(s,false);
   const level=ultimateLevel(h.id,i,sub==='snakeman');
   const difficulty=levelName(level,false);
   count++;
   if(level===3)hard++;
   const buttons={U_neutral:'Q',I_neutral:'E',W_U:'W + Q',W_I:'W + E',S_U:'S + Q',S_I:'S + E',O_ult:'R'};
   const rows=Object.entries(buttons).map(([slot,key])=>{
     const sk=skills[slot];
     const rage=getSkillRageCost(slot,sk);
     const info=slot==='O_ult'?geometry+' · '+timing+'<br><strong>'+effect+'</strong><br><b>Phần hai</b> · '+esc(stepGuide(h.id,i,false,sub==='snakeman')):skillGuide(h.id,slot,sk,false);
     return '<tr><td><b>'+key+'</b></td><td>'+esc(sk.name)+'</td><td>'+sk.damage+'</td><td>'+rage+' / '+getMobaSkillRageCost(slot,rage)+'</td><td>'+info+'</td></tr>';
   }).join('');
   return '<details><summary>'+(form.subModes?'Gear 4 · '+sub.toUpperCase():esc(form.name))+' <small>R · '+difficulty+'</small></summary><div><table><thead><tr><th>Phím</th><th>Tên chiêu</th><th>ST gốc</th><th>Nộ đơn / 3v3</th><th>Phạm vi và hiệu ứng</th></tr></thead>'+rows+'</table></div></details>';
 }).join('')).join('');
 return '<section data-level="'+signatureDifficulty(h.id,false)+'"><h2>'+esc(h.name)+'</h2>'+(usesRageForSkills(h.id)?'':'<p>Không cần nộ cho bộ chiêu. Chiêu thường dùng năng lượng kỹ năng.</p>')+(dropGuide(h.id,false)?'<p>'+esc(dropGuide(h.id,false))+'</p>':'')+'<p class="signature"><b>Liên chiêu · '+signatureDifficulty(h.id,false)+'</b><br>'+esc(signatureGuide(h.id,false))+'</p><p>Combo · '+esc(HERO_CHAINS[h.id][0])+'</p><p><b>Nội tại R</b> · '+esc(passiveGuide(h.id,false))+'</p>'+forms+'</section>';
}).join('');

console.log(`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Grand Line · Sổ tay giao tranh</title><style>
body{margin:auto;max-width:1120px;padding:18px;background:#07101d;color:#dfeef8;font:15px/1.55 system-ui}h1,h2,p{margin:6px 0}h2{font-size:19px;color:#96e9ff}p,th{color:#adc0dc}section,aside{background:#0e1d31;border:1px solid #253d5e;border-radius:14px;padding:18px;margin:16px 0}aside{background:linear-gradient(125deg,#123754,#111e34)}b,strong,small{color:#ffda84}a{color:#7fe2f6}small{background:#332c28;padding:3px 8px;border-radius:6px;display:inline-block}summary{cursor:pointer;font-weight:650;padding:10px 0;border-top:1px solid #27415d}summary:hover{color:#ffdb8c}div{overflow:auto}table{border-collapse:collapse;width:100%;min-width:760px;font-size:14px}td,th{padding:8px;text-align:left;border-bottom:1px solid #263852}td:first-child,td:nth-child(4){white-space:nowrap}td:nth-child(2){width:31%}tr:last-child td{background:#112c41}*{box-sizing:border-box}nav{position:sticky;top:0;z-index:1;padding:8px 0;display:flex;flex-wrap:wrap;gap:8px;background:#07101df7}nav output{align-self:center;font-size:13px;color:#9fc7df}select{font:inherit;background:#10263c;color:#b2f6ff;border:1px solid #38718f;padding:9px;border-radius:9px}.signature{background:#102d3a;border-left:3px solid #60e6dc;padding:10px 14px;color:#e2fbff;margin:12px 0}.signature b{color:#72efe3}input{min-width:200px;flex:1;font:inherit;padding:13px;color:white;background:#152e48;border:1px solid #45b6d9;border-radius:9px}
</style><aside><b>GRAND LINE &nbsp; / &nbsp; 43 TƯỚNG</b><h1>Sổ tay giao tranh</h1>
<p>${count} bộ chiêu, gồm ${hard} chiêu cuối rất khó. Bảng tính riêng hai dạng Gear 4. Sát thương gốc và thời gian khống chế có thể thay đổi theo trang bị, kháng hiệu ứng và chế độ chơi.</p>
<p><b>R</b> chọn điểm rồi bấm chuột trái. Phần vàng thưởng 22% sát thương lên tướng. Tâm rỗng của vành khuyên là vùng an toàn. Vòng xanh lá đánh dấu phạm vi hỗ trợ.</p>
<p><b>3v3</b> mang Tốc Biến, giữ hướng và nhấn F lúc vận chiêu để dời cả vùng đánh tối đa 9,5 m trước nhịp đầu. Đòn đã phóng đi giữ quỹ đạo cũ.</p>
<p><b>6 × 6</b> bấm trái rồi phải hoặc kết hợp chuột với U hay E. Số lần bấm đầu đổi thứ tự ra chiêu. Số lần bấm sau chọn đòn kết từ xuyên, quét, hất, liên kích, đập đến phá đỡ đẩy lùi.</p><p><b>Phần hai của R</b> khác nhau ở từng tướng và từng dạng, không tốn thêm nộ. Khi thanh nhắc hiện ra, bấm lại R trước lúc hết giờ. Dấu trên đất cho biết đòn sau sẽ rơi ở đâu. Cách dùng nằm ở dòng R trong bảng của từng dạng.</p>
<p><b>Liên chiêu</b> chỉ tính đòn gây mất máu tướng. Bạn có 4,5 giây để nối mỗi bước, có thể xen đòn khác. Q và E tính cả biến thể W hoặc S. R nhiều nhịp chỉ được tính một lần. Hiệu ứng cường hóa đòn kế và hút máu áp dụng cho các đòn ngoài R.</p>
<p><b>Chỉ hai tướng nhặt dấu.</b> Robin sau timeskip dùng Q trúng tướng, nhặt một hoa rồi đánh thường trước khi nhặt tiếp. Brook Soul dùng R trúng tướng và nhặt một Kiếm ấn để đánh xa. Vòng mờ sẽ sáng lại sau khi dùng đòn cường hóa hoặc hết 2 giây.</p>
<a href="lien-chieu.png">Xem 12 hiệu ứng liên chiêu</a> · <a href="chuy-thu-an.png">Xem chùy sét và hai kiểu cường hóa</a> · <a href="combo-6x6.png">Xem 10 đòn kết 6 × 6</a></aside>
<nav><input type="search" aria-label="Tìm tướng hoặc chiêu" placeholder="Tìm tướng, chiêu, trang bị hoặc hiệu ứng…" id="search">
<select aria-label="Độ khó liên chiêu"><option value="">Mọi liên chiêu</option><option>Dễ</option><option>Vừa</option><option>Khó</option><option>Rất khó</option></select>
<output aria-live="polite"></output></nav>
<main>${list}
<section><h2>Trang bị 3v3</h2>
${MOBA_ITEMS_CATALOG.map(item=>'<details><summary>'+esc(item.nameVi)+' · '+item.cost+' G</summary><p>'+esc(item.descVi)+'</p>'+itemEffects(item,false).map(text=>'<p>'+esc(text)+'</p>').join('')+'</details>').join('')}
</section></main><p>Tham khảo cơ chế từ <a href="https://lienquan.garena.vn/hoc-vien/tuong-skin/">Học viện Liên Quân</a> và <a href="https://ddragon.leagueoflegends.com/cdn/16.24.1/data/vi_VN/championFull.json">dữ liệu tướng Riot 16.24.1</a>. Thông số trong bảng lấy từ Grand Line.</p>
<script>const fold=t=>t.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replaceAll('đ','d');const search=document.querySelector('input'),level=document.querySelector('select');
function filter(){
 const q=fold(search.value.trim());
 let count=0,items=0;
 for(const h of document.querySelectorAll('section')){
   const match=Array.from(h.children).some(el=>el.tagName!=='DETAILS' && fold(el.textContent).includes(q));
   let any=false;
   for(const f of h.querySelectorAll('details')){
     f.hidden=!match&&!fold(f.textContent).includes(q);
     if(!f.hidden){any=true;if(!h.dataset.level&&!level.value)items++}
   }
   h.hidden=!any||Boolean(level.value && h.dataset.level!==level.value);
   if(!h.hidden && h.dataset.level)count++;
 }
 document.querySelector('output').textContent=count+' tướng'+(items?' · '+items+' trang bị':'');
}
search.oninput=level.onchange=filter;
filter();
</script></html>`);
