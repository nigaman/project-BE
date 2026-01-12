from flask import Flask, request, jsonify
from flask_cors import CORS
from ultralytics import YOLO
from PIL import Image
import io
import numpy as np
from collections import Counter

app = Flask(__name__)
CORS(app)

model = YOLO("best.pt")

@app.route("/")
def home():
    return "Backend running"

@app.route("/predict", methods=["POST"])
def predict():
    files = request.files.getlist("images")
    if not files:
        return jsonify({"error": "No images received"}), 400

    images = []
    valid_images = 0

    for file in files:
        try:
            img = Image.open(io.BytesIO(file.read())).convert("RGB")
            img = img.resize((224, 224))  # 🔥 IMPORTANT
            images.append(np.array(img))
            valid_images += 1
        except:
            continue

    if valid_images == 0:
        return jsonify({"error": "No valid images"}), 400

    results = model(images)

    breeds = []
    confidences = []
    per_image = []

    for r in results:
        cls = int(r.probs.top1)
        conf = float(r.probs.top1conf)
        breed = model.names[cls]

        breeds.append(breed)
        confidences.append(conf)

        per_image.append({
            "breed": breed,
            "confidence": round(conf * 100, 2)
        })

    breed_count = Counter(breeds)
    final_breed, count = breed_count.most_common(1)[0]

    agreement = count / len(breeds)
    avg_conf = sum(confidences) / len(confidences)

    adjusted_conf = avg_conf * agreement * 100

    # 🔥 HONEST TRUST LOGIC
    if agreement >= 0.8 and adjusted_conf >= 75:
        trust = "HIGH"
    elif agreement >= 0.5:
        trust = "MEDIUM"
    else:
        trust = "LOW"

    return jsonify({
        "final_breed": final_breed,
        "confidence": round(adjusted_conf, 2),
        "agreement": round(agreement * 100, 2),
        "trust": trust,
        "per_image": per_image,
        "warning": "Images disagree" if trust == "LOW" else ""
    })

if __name__ == "__main__":
    app.run(debug=True)
