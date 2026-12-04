"""
PathoCell AI - Multiple Instance Learning (Attention-MIL) Model
Implementation of Gated Attention Deep MIL (Ilse et al., 2018 / CLAM)
with EfficientNet-B0 feature encoder (1280-d embeddings).
"""

import torch
import torch.nn as nn
import torch.nn.functional as F
import torchvision.models as models
from typing import Dict, Any, Tuple, Optional


class GatedAttentionMIL(nn.Module):
    """
    Gated Attention Multiple Instance Learning slide aggregator.
    
    Formula:
        a_i = softmax( w^T (tanh(V * h_i) * sigmoid(U * h_i)) )
        z   = sum_i (a_i * h_i)
        logits = Classifier(z)
    """
    def __init__(self, in_features: int = 1280, hidden_dim: int = 512, num_classes: int = 5):
        super().__init__()
        self.in_features = in_features
        self.hidden_dim = hidden_dim
        self.num_classes = num_classes

        # Attention network (tanh branch V and sigmoid gating branch U)
        self.attention_V = nn.Sequential(
            nn.Linear(in_features, hidden_dim),
            nn.Tanh()
        )
        self.attention_U = nn.Sequential(
            nn.Linear(in_features, hidden_dim),
            nn.Sigmoid()
        )
        self.attention_w = nn.Linear(hidden_dim, 1)

        # Slide-level classifier head
        self.classifier = nn.Sequential(
            nn.Linear(in_features, hidden_dim // 2),
            nn.ReLU(),
            nn.Dropout(p=0.25),
            nn.Linear(hidden_dim // 2, num_classes)
        )

    def forward(self, features: torch.Tensor) -> Tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
        """
        Forward pass over a bag of tile features.
        
        Args:
            features: Tensor of shape (N, in_features) where N is number of tiles
            
        Returns:
            logits: (1, num_classes)
            attention_weights: (N,) normalized attention distribution summing to 1.0
            slide_embedding: (1, in_features)
        """
        # Ensure 2D (N, D)
        if features.dim() == 3:
            features = features.squeeze(0)
            
        # Gated attention scores
        a_v = self.attention_V(features)  # (N, hidden_dim)
        a_u = self.attention_U(features)  # (N, hidden_dim)
        gated_attn = a_v * a_u            # element-wise gating
        
        raw_scores = self.attention_w(gated_attn).squeeze(-1) # (N,)
        attention_weights = F.softmax(raw_scores, dim=0)      # (N,) sums to 1.0

        # Weighted aggregate embedding z
        slide_embedding = torch.sum(attention_weights.unsqueeze(-1) * features, dim=0, keepdim=True) # (1, D)

        # Classification logits
        logits = self.classifier(slide_embedding) # (1, num_classes)

        return logits, attention_weights, slide_embedding


class TileFeatureExtractor(nn.Module):
    """
    EfficientNet-B0 tile feature extractor.
    Outputs 1280-dimensional embeddings per 256x256 biopsy tile.
    """
    def __init__(self, pretrained: bool = True):
        super().__init__()
        # Load standard EfficientNet-B0
        try:
            weights = models.EfficientNet_B0_Weights.DEFAULT if pretrained else None
            base_model = models.efficientnet_b0(weights=weights)
        except Exception:
            base_model = models.efficientnet_b0(pretrained=pretrained)

        # Remove the classification head, keep features & pooling
        self.features = base_model.features
        self.avgpool = base_model.avgpool
        self.out_dim = 1280
        
        # Freeze encoder for rapid feature extraction
        for param in self.parameters():
            param.requires_grad = False

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        """
        x: (B, 3, 256, 256) normalized tile images
        returns: (B, 1280) embedding vectors
        """
        feats = self.features(x)
        pooled = self.avgpool(feats)
        flattened = torch.flatten(pooled, 1)
        return flattened


class PathoCellMILModel(nn.Module):
    """
    Full End-to-End Model combining Tile Feature Extractor and Gated Attention-MIL Head.
    """
    def __init__(self, num_classes: int = 5, pretrained_encoder: bool = True):
        super().__init__()
        self.encoder = TileFeatureExtractor(pretrained=pretrained_encoder)
        self.mil_head = GatedAttentionMIL(in_features=1280, hidden_dim=512, num_classes=num_classes)
        self.num_classes = num_classes

    def forward(self, tile_images: torch.Tensor) -> Tuple[torch.Tensor, torch.Tensor]:
        """
        tile_images: (N, 3, 256, 256)
        """
        features = self.encoder(tile_images)
        logits, attention_weights, _ = self.mil_head(features)
        return logits, attention_weights
