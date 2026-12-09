const locations=[{id:'B01',name:'ท่าเรือ',close:'18:00'},{id:'T07',name:'ตลาดเหนือ',close:'21:30'},{id:'E04',name:'ประตูตะวันออก',close:'20:15'}];
const $=s=>document.querySelector(s);
let point=locations[0];
for(const loc of locations){
 const option=new Option(loc.name,loc.id);$('#compact select').add(option);
 const label=document.createElement('label'),r=document.createElement('input');r.type='radio';r.name='point';r.value=loc.id;label.append(r,loc.name);$('#wide').append(label);
}
function renderChoice(){
 $('#compact select').value=point.id;
 for(const radio of document.querySelectorAll('#wide input')) radio.checked=radio.value===point.id;
 $('#detail').textContent=point.name+' · ปิด '+point.close;
}
$('#picker').onchange=event=>{point=locations.find(loc=>loc.id===event.target.value);renderChoice()};
renderChoice();
$('#submit').onclick=()=>{$('#place').textContent=point.name;$('#code').textContent=point.id;$('#close').textContent=point.close;$('#picker').hidden=true;$('#receipt').hidden=false};
$('#again').onclick=()=>{$('#receipt').hidden=true;$('#picker').hidden=false};
