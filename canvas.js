(function(){
  const canvas = document.getElementById('drawingCanvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const tools = document.querySelectorAll('.tool');
  const sizeEl = document.getElementById('size');
  const strokeEl = document.getElementById('strokeColor');
  const fillEl = document.getElementById('fillColor');
  const fillToggle = document.getElementById('fillToggle');
  const currentToolLabel = document.getElementById('currentTool');
  const imageLoader = document.getElementById('imageLoader');
  const undoStack = [];
  let width, height, scale = window.devicePixelRatio || 1;
  let tool = 'brush';
  let drawing = false;
  let start = {x:0,y:0}, last = {x:0,y:0};

  function resizeCanvas(){
    const wrap = canvas.parentElement;
    width = Math.max(800, wrap.clientWidth - 24);
    height = Math.max(500, wrap.clientHeight - 24);
    canvas.width = Math.floor(width * scale);
    canvas.height = Math.floor(height * scale);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    redrawFromHistory();
  }

  window.addEventListener('resize', () => { resizeCanvas(); });
  resizeCanvas();

  tools.forEach(btn => {
    btn.addEventListener('click', ()=>{
      tools.forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      tool = btn.dataset.tool;
      currentToolLabel.textContent = btn.title || tool;
      if (tool === 'image') imageLoader.click();
    });
  });
  document.querySelector('.tool[data-tool="brush"]').classList.add('active');

  function pointerToCanvas(e){
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: (clientX - rect.left), y: (clientY - rect.top) };
  }

  function pushUndo(){
    try {
      const data = canvas.toDataURL('image/png');
      undoStack.push(data);
      if (undoStack.length > 30) undoStack.shift();
    } catch(e){ console.warn('no undo:', e); }
  }

  function redrawFromHistory(){
    if (undoStack.length === 0) {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0,0,canvas.width/scale,canvas.height/scale);
      return;
    }
    const img = new Image();
    img.onload = ()=> { ctx.clearRect(0,0,canvas.width,canvas.height); ctx.drawImage(img,0,0,canvas.width/scale,canvas.height/scale); };
    img.src = undoStack[undoStack.length-1];
  }

  function setCtxStyles(){
    ctx.lineWidth = Number(sizeEl.value);
    ctx.strokeStyle = strokeEl.value;
    ctx.fillStyle = fillEl.value;
    ctx.globalCompositeOperation = (tool === 'erase') ? 'destination-out' : 'source-over';
  }

  function down(e){
    e.preventDefault();
    drawing = true;
    start = pointerToCanvas(e);
    last = {...start};
    setCtxStyles();
    if (tool === 'brush' || tool === 'erase') {
      pushUndo();
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
    } else {
      pushUndo();
    }
  }

  function move(e){
    if (!drawing) return;
    const p = pointerToCanvas(e);
    setCtxStyles();
    if (tool === 'brush' || tool === 'erase') {
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      last = p;
    } else {
      const img = new Image();
      img.onload = ()=>{
        ctx.clearRect(0,0,canvas.width/scale,canvas.height/scale);
        ctx.drawImage(img,0,0,canvas.width/scale,canvas.height/scale);
        drawShapePreview(start.x, start.y, p.x, p.y);
      };
      img.src = undoStack[undoStack.length-1];
    }
  }

  function up(e){
    if (!drawing) return;
    drawing = false;
    const p = pointerToCanvas(e);
    setCtxStyles();
    if (tool === 'brush' || tool === 'erase') {
      ctx.closePath();
    } else {
      drawShapePreview(start.x, start.y, p.x, p.y, true);
    }
  }

  function drawShapePreview(x1,y1,x2,y2, finalize=false){
    const opts = { fill: fillToggle.checked };
    if (finalize) {
    
      ctx.beginPath();
    }
    ctx.lineWidth = Number(sizeEl.value);
    ctx.strokeStyle = strokeEl.value;
    ctx.fillStyle = fillEl.value;
    switch(tool){
      case 'line': Figuras.line(ctx,x1,y1,x2,y2,opts); break;
      case 'rect': Figuras.rect(ctx,x1,y1,x2,y2,opts); break;
      case 'circle': Figuras.circle(ctx,x1,y1,x2,y2,opts); break;
      case 'star': Figuras.star(ctx,x1,y1,x2,y2,opts); break;
      default: break;
    }
  }

  // Eventos
  canvas.addEventListener('mousedown', down);
  canvas.addEventListener('touchstart', down, {passive:false});
  canvas.addEventListener('mousemove', move);
  canvas.addEventListener('touchmove', move, {passive:false});
  window.addEventListener('mouseup', up);
  window.addEventListener('touchend', up);

  document.getElementById('clear').addEventListener('click', ()=>{
    pushUndo();
    ctx.clearRect(0,0,canvas.width/scale,canvas.height/scale);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0,0,canvas.width/scale,canvas.height/scale);
  });

  document.getElementById('undo').addEventListener('click', ()=>{
    if (undoStack.length < 2) {
    
      undoStack.length = 0;
      redrawFromHistory();
      return;
    }
    undoStack.pop();
    redrawFromHistory();
  });

  document.getElementById('download').addEventListener('click', ()=>{
    const link = document.createElement('a');
    link.download = 'mi_dibujo.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  });

  // Imagen
  imageLoader.addEventListener('change', (e)=>{
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(ev){
      const img = new Image();
      img.onload = function(){
        pushUndo();
        
        const cw = canvas.width/scale, ch = canvas.height/scale;
        const ratio = Math.min(cw/img.width, ch/img.height, 1);
        const w = img.width * ratio, h = img.height * ratio;
        const x = (cw - w)/2, y = (ch - h)/2;
        ctx.drawImage(img, x, y, w, h);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
 
    e.target.value = '';
   
    document.querySelector('.tool[data-tool="brush"]').click();
  });


  canvas.addEventListener('touchstart', (e)=>{ e.preventDefault(); }, {passive:false});


  pushUndo();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0,0,canvas.width/scale,canvas.height/scale);

  window.appState = {
    getCanvasDataURL: ()=> canvas.toDataURL(),
    setTool: (t)=> { document.querySelector('.tool[data-tool="'+t+'"]').click(); }
  };

})();
