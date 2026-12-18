"""Fine-tuning entry point for the freshness classifier.

Not part of the live inference API — run manually/offline once a labeled
dataset is available:

    python -m training.train --dataset-root /path/to/dataset --epochs 10

Produces a weights file consumable by app.classifier.EfficientNetFreshnessClassifier
via the AI_SERVICE model_weights_path setting.
"""

import argparse
import logging

import torch
import torch.nn as nn
from torch.optim import AdamW
from torchvision.models import EfficientNet_B0_Weights, efficientnet_b0

from app.classifier import LABELS
from training.dataset import build_dataloaders

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def build_model(device: torch.device) -> nn.Module:
    model = efficientnet_b0(weights=EfficientNet_B0_Weights.IMAGENET1K_V1)
    in_features = model.classifier[1].in_features
    model.classifier[1] = nn.Linear(in_features, len(LABELS))
    return model.to(device)


def run_epoch(model: nn.Module, loader, criterion, optimizer, device: torch.device, train: bool) -> tuple[float, float]:
    model.train(mode=train)
    total_loss, correct, total = 0.0, 0, 0

    context = torch.enable_grad() if train else torch.no_grad()
    with context:
        for images, labels in loader:
            images, labels = images.to(device), labels.to(device)

            if train:
                optimizer.zero_grad()

            outputs = model(images)
            loss = criterion(outputs, labels)

            if train:
                loss.backward()
                optimizer.step()

            total_loss += loss.item() * images.size(0)
            correct += (outputs.argmax(dim=1) == labels).sum().item()
            total += images.size(0)

    return total_loss / max(total, 1), correct / max(total, 1)


def main() -> None:
    parser = argparse.ArgumentParser(description="Fine-tune the FreshShare AI freshness classifier.")
    parser.add_argument("--dataset-root", required=True, help="Path to the ImageFolder-structured dataset.")
    parser.add_argument("--epochs", type=int, default=10)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--lr", type=float, default=1e-4)
    parser.add_argument("--output", default="models/freshness_efficientnet.pt")
    parser.add_argument("--device", default="cuda" if torch.cuda.is_available() else "cpu")
    args = parser.parse_args()

    device = torch.device(args.device)
    train_loader, val_loader = build_dataloaders(args.dataset_root, batch_size=args.batch_size)

    model = build_model(device)
    criterion = nn.CrossEntropyLoss()
    optimizer = AdamW(model.parameters(), lr=args.lr)

    best_val_accuracy = 0.0
    for epoch in range(1, args.epochs + 1):
        train_loss, train_acc = run_epoch(model, train_loader, criterion, optimizer, device, train=True)
        val_loss, val_acc = run_epoch(model, val_loader, criterion, optimizer, device, train=False)

        logger.info(
            "epoch %d/%d | train_loss=%.4f train_acc=%.4f | val_loss=%.4f val_acc=%.4f",
            epoch, args.epochs, train_loss, train_acc, val_loss, val_acc,
        )

        if val_acc > best_val_accuracy:
            best_val_accuracy = val_acc
            torch.save(model.state_dict(), args.output)
            logger.info("Saved new best model (val_acc=%.4f) to %s", val_acc, args.output)

    logger.info("Training complete. Best val_acc=%.4f", best_val_accuracy)


if __name__ == "__main__":
    main()
