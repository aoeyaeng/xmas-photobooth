const canvas = document.getElementById('main-canvas');
const ctx = canvas.getContext('2d');
const container = document.getElementById('photobooth-container');
const video = document.getElementById('webcam-video'); 
let videoStream = null; 

const uploadInput = document.getElementById('image-upload-input');
const uploadFileBtn = document.getElementById('upload-file-btn');
const captureBtn = document.getElementById('capture-btn');
const retryBtn = document.getElementById('retry-btn');
const downloadBtn = document.getElementById('download-btn');
const countdownOverlay = document.getElementById('countdown-overlay');
const countdownNumber = document.getElementById('countdown-number');

let currentStickerElements = []; 

let selectedStickerItem = null; 
const controlPanel = document.getElementById('sticker-control-panel');
const deleteBtn = document.getElementById('delete-sticker-btn');
const scaleUpBtn = document.getElementById('scale-up-btn');
const scaleDownBtn = document.getElementById('scale-down-btn');
const rotateLeftBtn = document.getElementById('rotate-left-btn');
const rotateRightBtn = document.getElementById('rotate-right-btn');


const BASE_STICKER_SIZE = 150; 
const INITIAL_CSS_POS = 100;    


const LAYOUT_CONFIG = {
    '1_pic': { 
        w: 1200, 
        h: 1500, 
        frame_src: 'assets/frame_1_pic.png', 
        slots: [
            { x: 120, y: 121, w: 963, h: 1095 }         
        ]
    },
};
const currentLayout = '1_pic';

let frameImage = new Image(); 
frameImage.src = LAYOUT_CONFIG[currentLayout].frame_src;


async function startWebcam() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            video: {
                width: { ideal: 1200 }, 
                height: { ideal: 1500 }, 
                facingMode: "user" 
            }
        });
        video.srcObject = stream;
        videoStream = stream;
        video.play();
        
    } catch (err) {
        console.error("ไม่สามารถเข้าถึงกล้องเว็บแคมได้:", err);
    }
}

function stopWebcam() {
    if (videoStream) {
        videoStream.getTracks().forEach(track => track.stop());
        videoStream = null;
    }
}

function drawPhotobooth(source) { 
    const config = LAYOUT_CONFIG[currentLayout];
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    if (source && (source instanceof HTMLVideoElement || source instanceof Image)) {
        
        const sourceW = source.videoWidth || source.width;
        const sourceH = source.videoHeight || source.height;

        const spot = config.slots[0]; 
        const targetRatio = spot.w / spot.h; 
        const sourceRatio = sourceW / sourceH; 

        let srcX = 0, srcY = 0, srcW = sourceW, srcH = sourceH;
        
        if (sourceRatio > targetRatio) {
            srcW = sourceH * targetRatio;
            srcX = (sourceW - srcW) / 2;
        } else {
            srcH = sourceW / targetRatio;
            srcY = (sourceH - srcH) / 2;
        }
        
        ctx.save();
        const centerX = canvas.width / 2;
        
        if (source instanceof HTMLVideoElement) {
            ctx.translate(centerX, 0); 
            ctx.scale(-1, 1); 
            ctx.translate(-centerX, 0); 
        }

        config.slots.forEach(spot => {
            ctx.drawImage(
                source,
                srcX, srcY, srcW, srcH,       
                spot.x, spot.y, spot.w, spot.h 
            );
        });
        
        ctx.restore(); 
    }
    
    if (frameImage.complete) {
        ctx.drawImage(frameImage, 0, 0, config.w, config.h);
    } 
    
    const scaleFactor = canvas.width / container.offsetWidth;

    currentStickerElements.forEach(item => {
        
        const stickerEl = item.el;
        
        const transformMatrix = window.getComputedStyle(stickerEl).transform;
        const matrixValues = transformMatrix.match(/matrix.*\((.+)\)/);
        if (!matrixValues) return; 
        
        const tx = parseFloat(matrixValues[1].split(', ')[4] || 0); 
        const ty = parseFloat(matrixValues[1].split(', ')[5] || 0); 

        const currentScale = item.scale;
        const currentRotate = item.rotate;


        const initialCssX = INITIAL_CSS_POS; 
        const initialCssY = INITIAL_CSS_POS; 
        
        let canvasW = BASE_STICKER_SIZE * scaleFactor * currentScale;
        let canvasH = BASE_STICKER_SIZE * scaleFactor * currentScale;
        
        const stickerCenterX = (initialCssX + tx) * scaleFactor + (canvasW / 2);
        const stickerCenterY = (initialCssY + ty) * scaleFactor + (canvasH / 2);


        ctx.save();
        
        ctx.translate(stickerCenterX, stickerCenterY);
        
        ctx.rotate(currentRotate * Math.PI / 180); 
        
        ctx.drawImage(item.image, -canvasW / 2, -canvasH / 2, canvasW, canvasH);
        
        ctx.restore();
    });
}

captureBtn.addEventListener('click', () => {
    if (!videoStream || video.paused) {
        alert("กล้องยังไม่พร้อม กรุณารอสักครู่!");
        return;
    }
    startCountdown(3); 
});

function startCountdown(start) {
    let count = start;
    countdownNumber.textContent = count;
    countdownOverlay.style.display = 'flex'; 
    hideAllControls(); 
    deselectSticker(); 

    const timer = setInterval(() => {
        count--;
        countdownNumber.textContent = count;

        if (count < 1) {
            clearInterval(timer);
            countdownOverlay.style.display = 'none';
            
            currentStickerElements.forEach(item => item.el.style.opacity = 0);

            video.style.opacity = 0; 
            drawPhotobooth(video); 
            
            stopWebcam();

            showPostCaptureControls();
        }
    }, 1000); 
}

retryBtn.addEventListener('click', () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    video.style.opacity = 1; 
    
    drawPhotobooth(null); 
    
    currentStickerElements.forEach(item => item.el.remove());
    currentStickerElements = [];
    
    deselectSticker(); 
    showPreCaptureControls();
    
    startWebcam(); 
});

downloadBtn.addEventListener('click', () => {
    currentStickerElements.forEach(item => item.el.style.opacity = 0);
    
    const imageURL = canvas.toDataURL('image/png'); 
    const link = document.createElement('a');
    
    link.download = `photobooth_christmas.png`;
    link.href = imageURL;
    
    link.style.display = 'none';
    
    document.body.appendChild(link);
    
    setTimeout(() => {
        try {
            link.click();
        } catch (e) {
            console.error("Download failed, possibly due to browser restriction:", e);
        } finally {
            currentStickerElements.forEach(item => item.el.style.opacity = 1);
            
            document.body.removeChild(link);
        }
    }, 50); 
});

uploadFileBtn.addEventListener('click', () => uploadInput.click());
uploadInput.addEventListener('change', handleImageUpload);

function handleImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            stopWebcam();
            video.style.opacity = 0;
            
            currentStickerElements.forEach(item => item.el.style.opacity = 0);

            drawPhotobooth(img); 
            
            showPostCaptureControls();
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function hideAllControls() {
    captureBtn.style.display = 'none';
    uploadFileBtn.style.display = 'none';
    retryBtn.style.display = 'none';
    downloadBtn.style.display = 'none';
}

function showPreCaptureControls() {
    hideAllControls();
    captureBtn.style.display = 'block';
    uploadFileBtn.style.display = 'block';
}

function showPostCaptureControls() {
    hideAllControls();
    retryBtn.style.display = 'block';
    downloadBtn.style.display = 'block';
}

window.onload = function() {
    showPreCaptureControls(); 
    startWebcam(); 
    
    if (frameImage.complete) {
        drawPhotobooth(null);
    } else {
        frameImage.onload = () => drawPhotobooth(null); 
    }
};

function createStickerElement(src) {
    
    const image = new Image();
    image.onload = () => {

        const newSticker = document.createElement('img');
        newSticker.src = src;
        newSticker.className = 'active-sticker';
        newSticker.style.width = `${BASE_STICKER_SIZE}px`; 
        newSticker.style.height = `${BASE_STICKER_SIZE}px`; 
        newSticker.style.position = 'absolute';
        newSticker.style.top = `${INITIAL_CSS_POS}px`; 
        newSticker.style.left = `${INITIAL_CSS_POS}px`; 
        newSticker.style.zIndex = 20; 
        newSticker.style.cursor = 'grab'; 
        newSticker.style.display = 'block'; 
        newSticker.style.opacity = 1; 

        const newItem = {
            el: newSticker,
            image: image, 
            scale: 1.0, 
            rotate: 0
        };

        newSticker.dataset.scale = newItem.scale; 
        newSticker.dataset.rotate = newItem.rotate;
        newSticker.style.transform = `translate3d(0, 0, 0) scale(${newItem.scale}) rotate(${newItem.rotate}deg)`; 
        
        container.appendChild(newSticker);
        currentStickerElements.push(newItem);
        
        setupDragHandlers(newSticker, newItem);
        
        selectSticker(newItem); 
    };
    image.src = src;
}

document.querySelectorAll('.sticker-item').forEach(sticker => {
    sticker.addEventListener('click', (e) => {
        createStickerElement(e.target.src);
    });
});

function setupDragHandlers(el, item) { 
    let active = false;
    let currentX = 0;
    let currentY = 0;
    let initialX;
    let initialY;
    let xOffset = 0; 
    let yOffset = 0;

    el.addEventListener("mousedown", dragStart);
    container.addEventListener("mousemove", drag);
    container.addEventListener("mouseup", dragEnd);

    function dragStart(e) {
        selectSticker(item); 

        const style = window.getComputedStyle(el);
        const transformMatrix = style.transform.match(/matrix.*\((.+)\)/);
        if (transformMatrix) {
            const matrixValues = transformMatrix[1].split(', ');
            xOffset = parseFloat(matrixValues[4] || 0);
            yOffset = parseFloat(matrixValues[5] || 0);
        } else {
             xOffset = 0;
             yOffset = 0;
        }

        initialX = e.clientX - xOffset;
        initialY = e.clientY - yOffset;
        
        el.style.cursor = 'grabbing';
        active = true;
    }

    function drag(e) {
        if (active) {
            e.preventDefault(); 
            
            currentX = e.clientX - initialX;
            currentY = e.clientY - initialY;
            
            xOffset = currentX;
            yOffset = currentY;

            setTranslate(currentX, currentY, el);
        }
    }

    function dragEnd(e) {
        el.style.cursor = 'grab';
        active = false;
    }

    function setTranslate(xPos, yPos, el) {

        let currentScale = item.scale;
        let currentRotate = item.rotate;
        
        el.style.transform = `translate3d(${xPos}px, ${yPos}px, 0) scale(${currentScale}) rotate(${currentRotate}deg)`;
    }
}

function selectSticker(item) { 
    if (selectedStickerItem && selectedStickerItem !== item) {
        selectedStickerItem.el.classList.remove('selected');
    }
    
    selectedStickerItem = item;
    item.el.classList.add('selected');
    
    controlPanel.style.display = 'block';
}

function deselectSticker() {
    if (selectedStickerItem) {
        selectedStickerItem.el.classList.remove('selected');
        selectedStickerItem = null;
    }
    controlPanel.style.display = 'none';
}

function deleteSticker(itemToDelete) {
    itemToDelete.el.remove();
    
    currentStickerElements = currentStickerElements.filter(item => item !== itemToDelete);
    
    if (selectedStickerItem === itemToDelete) {
        deselectSticker();
    }
}

deleteBtn.addEventListener('click', () => {
    if (selectedStickerItem) {
        deleteSticker(selectedStickerItem);
    }
});

scaleUpBtn.addEventListener('click', () => adjustStickerTransform(0.1, 0));
scaleDownBtn.addEventListener('click', () => adjustStickerTransform(-0.1, 0));

rotateLeftBtn.addEventListener('click', () => adjustStickerTransform(0, -15));
rotateRightBtn.addEventListener('click', () => adjustStickerTransform(0, 15));

function adjustStickerTransform(scaleDelta, rotateDelta) {
    if (!selectedStickerItem) return;

    let item = selectedStickerItem;
    let currentScale = item.scale;
    let currentRotate = item.rotate;

    let newScale = Math.max(0.3, currentScale + scaleDelta); 
    let newRotate = currentRotate + rotateDelta;

    item.scale = newScale;
    item.rotate = newRotate;
    item.el.dataset.scale = newScale;
    item.el.dataset.rotate = newRotate;

    const style = window.getComputedStyle(item.el);
    const transformMatrix = style.transform.match(/matrix.*\((.+)\)/);
    let tx = 0; let ty = 0;
    if (transformMatrix) {
        const matrixValues = transformMatrix[1].split(', ');
        tx = parseFloat(matrixValues[4] || 0);
        ty = parseFloat(matrixValues[5] || 0);
    }

    item.el.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${newScale}) rotate(${newRotate}deg)`;
}

document.addEventListener('mousedown', (e) => {
    const palette = document.getElementById('sticker-palette');

    if (selectedStickerItem && 
        !container.contains(e.target) && 
        !controlPanel.contains(e.target) && 
        !palette.contains(e.target)) 
    {
        deselectSticker();
    }
});