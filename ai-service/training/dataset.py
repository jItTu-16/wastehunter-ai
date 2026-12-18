"""Dataset loader for fine-tuning the freshness classifier.

Expects a directory structured for torchvision.datasets.ImageFolder, i.e.:

    dataset_root/
        fresh/*.jpg
        moderately_fresh/*.jpg
        consume_soon/*.jpg
        not_recommended/*.jpg

Class folder names must match app.schemas.FreshnessLabel values exactly so
that ImageFolder's alphabetical class-to-index mapping lines up with
app.classifier.LABELS (which is also alphabetically-independent — see
`build_dataloaders` below, which reorders indices to match LABELS explicitly
rather than relying on alphabetical folder order).
"""

from pathlib import Path

from torch.utils.data import DataLoader, Dataset, random_split
from torchvision import transforms
from torchvision.datasets import ImageFolder

from app.classifier import LABELS

# Matches the normalization EfficientNet_B0_Weights.IMAGENET1K_V1.transforms()
# applies at inference time, plus training-time augmentation.
TRAIN_TRANSFORMS = transforms.Compose(
    [
        transforms.RandomResizedCrop(224, scale=(0.8, 1.0)),
        transforms.RandomHorizontalFlip(),
        transforms.ColorJitter(brightness=0.15, contrast=0.15, saturation=0.15),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ]
)


class RemappedLabelDataset(Dataset):
    """Wraps an ImageFolder dataset, remapping its class indices onto the
    fixed LABELS order the inference code expects, regardless of the
    alphabetical order ImageFolder assigns by default."""

    def __init__(self, image_folder: ImageFolder) -> None:
        self.image_folder = image_folder
        folder_classes = image_folder.classes
        self.index_map = {
            folder_idx: LABELS.index(folder_class_name)
            for folder_idx, folder_class_name in enumerate(folder_classes)
            if folder_class_name in [label.value for label in LABELS]
        }

    def __len__(self) -> int:
        return len(self.image_folder)

    def __getitem__(self, idx: int):
        image, folder_label_idx = self.image_folder[idx]
        remapped_label = self.index_map[folder_label_idx]
        return image, remapped_label


def build_dataloaders(
    dataset_root: str, batch_size: int = 32, val_split: float = 0.15, num_workers: int = 2
) -> tuple[DataLoader, DataLoader]:
    root = Path(dataset_root)
    if not root.is_dir():
        raise FileNotFoundError(
            f"Dataset root '{dataset_root}' does not exist. Create it with one subfolder per "
            f"freshness label: {[label.value for label in LABELS]}."
        )

    full_dataset = ImageFolder(root=str(root), transform=TRAIN_TRANSFORMS)
    remapped = RemappedLabelDataset(full_dataset)

    val_size = int(len(remapped) * val_split)
    train_size = len(remapped) - val_size
    train_subset, val_subset = random_split(remapped, [train_size, val_size])

    train_loader = DataLoader(train_subset, batch_size=batch_size, shuffle=True, num_workers=num_workers)
    val_loader = DataLoader(val_subset, batch_size=batch_size, shuffle=False, num_workers=num_workers)
    return train_loader, val_loader
