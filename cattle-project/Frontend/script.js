/* ================= GLOBAL ================= */
const MAX_IMAGES = 5;
let imageStore = [];

/* ================= THEME TOGGLE ================= */
const themeToggle = document.getElementById("themeToggle");
if (localStorage.getItem("theme") === "light") {
  document.body.classList.add("light");
  if (themeToggle) themeToggle.textContent = "☀️";
}
if (themeToggle) {
  themeToggle.onclick = () => {
    document.body.classList.toggle("light");
    const isLight = document.body.classList.contains("light");
    localStorage.setItem("theme", isLight ? "light" : "dark");
    themeToggle.textContent = isLight ? "☀️" : "🌙";
  };
}

/* ================= CAMERA ================= */
function startCamera() {
  const video = document.getElementById("video");
  navigator.mediaDevices.getUserMedia({ video: true })
    .then(stream => {
      video.srcObject = stream;
      video.play();
    })
    .catch(() => alert("Camera permission denied"));
}

function captureImage() {
  if (imageStore.length >= MAX_IMAGES) {
    alert("Maximum 5 images allowed");
    return;
  }

  const video = document.getElementById("video");
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext("2d").drawImage(video, 0, 0);

  imageStore.push({ src: canvas.toDataURL("image/png") });
  renderPreview();
}

/* ================= UPLOAD ================= */
const imageInput = document.getElementById("imageInput");
if (imageInput) {
  imageInput.addEventListener("change", () => {
    [...imageInput.files].forEach(file => {
      if (imageStore.length >= MAX_IMAGES) return;
      const reader = new FileReader();
      reader.onload = () => {
        imageStore.push({ src: reader.result });
        renderPreview();
      };
      reader.readAsDataURL(file);
    });
    imageInput.value = "";
  });
}

/* ================= PREVIEW ================= */
function renderPreview() {
  const preview = document.getElementById("preview");
  preview.innerHTML = "";
  imageStore.forEach((item, index) => {
    const wrap = document.createElement("div");
    wrap.className = "preview-item";

    const img = document.createElement("img");
    img.src = item.src;

    const del = document.createElement("button");
    del.textContent = "×";
    del.onclick = () => {
      imageStore.splice(index, 1);
      renderPreview();
    };

    wrap.append(img, del);
    preview.appendChild(wrap);
  });
}

/* ================= DETECT (FIXED) ================= */
async function detectBreed() {
  if (imageStore.length === 0) {
    alert("Please add at least one image");
    return;
  }

  document.getElementById("loading").style.display = "block";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000); // 20s timeout

  const formData = new FormData();
  imageStore.forEach((img, i) => {
    formData.append("images", dataURLtoBlob(img.src), `img${i}.jpg`);
  });

  try {
    const response = await fetch("http://127.0.0.1:5000/predict", {
      method: "POST",
      body: formData,
      signal: controller.signal
    });

    clearTimeout(timeout);

    if (!response.ok) {
      throw new Error("Server error " + response.status);
    }

    const data = await response.json();

    localStorage.setItem("breed", data.final_breed);
    localStorage.setItem("confidence", data.confidence || data.average_confidence);
    localStorage.setItem("agreement", data.agreement || "");
    localStorage.setItem("trust", data.trust || "");
    localStorage.setItem("breed_info", JSON.stringify(data.breed_info || {}));
    localStorage.setItem("inputImages", JSON.stringify(imageStore));

    window.location.href = "result.html";

  } catch (err) {
    if (err.name === "AbortError") {
      alert("Analysis taking longer than usual. Please wait or try fewer images.");
    } else {
      alert("Server error. Check backend console.");
      console.error(err);
    }
  } finally {
    document.getElementById("loading").style.display = "none";
  }
}

/* ================= RESULT PAGE ================= */
const resultCard = document.getElementById("resultCard");
if (resultCard) {
  const breed = localStorage.getItem("breed");
  const confidence = localStorage.getItem("confidence");
  const trust = localStorage.getItem("trust");
  const info = JSON.parse(localStorage.getItem("breed_info") || "{}");
  const images = JSON.parse(localStorage.getItem("inputImages") || "[]");

  resultCard.innerHTML = `
    <h2>${breed}</h2>
    <p><strong>${confidence}%</strong> confidence</p>
    <p class="muted">Trust level: ${trust}</p>

    ${images[0] ? `<img src="${images[0].src}" style="max-width:300px;border-radius:18px;">` : ""}

    <div style="margin-top:24px;text-align:left">
      ${Object.entries(info).map(([k,v]) =>
        `<p><strong>${k}:</strong> ${v}</p>`
      ).join("")}
    </div>
  `;
}

/* ================= HELPER ================= */
function dataURLtoBlob(dataURL) {
  const arr = dataURL.split(",");
  const mime = arr[0].match(/:(.*?);/)[1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) u8arr[n] = bstr.charCodeAt(n);
  return new Blob([u8arr], { type: mime });
}
