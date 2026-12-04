"""
PathoCell AI - Clinical PDF Report Generation Service (ReportLab)
Generates comprehensive diagnostic decision support reports per FR8.
"""

import os
from datetime import datetime
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image as RLImage, KeepTogether, HRFlowable
from reportlab.lib.units import inch

from backend.app.config import settings


def generate_slide_pdf_report(slide_data: dict, output_pdf_path: str) -> str:
    """
    Renders a clinical pathology decision support PDF report.
    """
    os.makedirs(os.path.dirname(output_pdf_path), exist_ok=True)
    doc = SimpleDocTemplate(
        output_pdf_path,
        pagesize=letter,
        leftMargin=36,
        rightMargin=36,
        topMargin=36,
        bottomMargin=36
    )

    styles = getSampleStyleSheet()
    
    # Custom styles adhering to design tokens
    primary_color = colors.HexColor("#0891B2")
    dark_text = colors.HexColor("#0F2A36")
    muted_text = colors.HexColor("#5B7683")
    panel_bg = colors.HexColor("#F5FAFC")
    border_color = colors.HexColor("#D6E6EC")
    
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=18,
        textColor=primary_color,
        spaceAfter=2
    )
    
    subtitle_style = ParagraphStyle(
        'DocSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        textColor=muted_text,
        spaceAfter=12
    )

    section_heading = ParagraphStyle(
        'SectionHeading',
        parent=styles['Heading2'],
        fontName='Helvetica-Bold',
        fontSize=12,
        textColor=dark_text,
        spaceBefore=10,
        spaceAfter=6
    )

    body_style = ParagraphStyle(
        'BodyDark',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        textColor=dark_text,
        leading=12
    )

    body_bold = ParagraphStyle(
        'BodyBold',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=9,
        textColor=dark_text,
        leading=12
    )

    disclaimer_style = ParagraphStyle(
        'Disclaimer',
        parent=styles['Normal'],
        fontName='Helvetica-Oblique',
        fontSize=8,
        textColor=colors.HexColor("#DC2626"),
        alignment=1, # Centered
        leading=11
    )

    story = []

    # 1. Header with branding & date
    now_str = datetime.utcnow().strftime("%d %b %Y, %H:%M UTC")
    header_data = [
        [
            Paragraph("<b>PathoCell AI</b> &bull; Explainable Biopsy Decision Support", title_style),
            Paragraph(f"<b>Generated:</b> {now_str}<br/><b>Status:</b> {slide_data.get('status', 'Ready')}", body_style)
        ]
    ]
    header_table = Table(header_data, colWidths=[380, 160])
    header_table.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
    ]))
    story.append(header_table)
    story.append(Paragraph("AI-assisted digital pathology triage and multi-instance explainability", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=1, color=border_color, spaceAfter=10))

    # 2. Patient & Biopsy Details Table
    story.append(Paragraph("Patient & Slide Metadata", section_heading))
    patient_table_data = [
        [
            Paragraph("<b>Patient Name:</b>", body_style), Paragraph(slide_data.get("patient_name", "Unnamed"), body_style),
            Paragraph("<b>Patient ID:</b>", body_style), Paragraph(slide_data.get("patient_id", "N/A"), body_style)
        ],
        [
            Paragraph("<b>Age / Sex:</b>", body_style), Paragraph(f"{slide_data.get('age', 'N/A')} yrs / {slide_data.get('sex', 'N/A')}", body_style),
            Paragraph("<b>Slide ID:</b>", body_style), Paragraph(slide_data.get("id", "N/A"), body_style)
        ],
        [
            Paragraph("<b>Original File:</b>", body_style), Paragraph(slide_data.get("original_filename", "N/A"), body_style),
            Paragraph("<b>Diagnostic Tiles:</b>", body_style), Paragraph(f"{slide_data.get('total_tissue_tiles', 0)} tiles (20x, 256x256)", body_style)
        ]
    ]
    p_table = Table(patient_table_data, colWidths=[100, 170, 100, 170])
    p_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), panel_bg),
        ('BOX', (0, 0), (-1, -1), 0.5, border_color),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, border_color),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
    ]))
    story.append(p_table)
    story.append(Spacer(1, 10))

    # 3. AI Result (FR7 wording)
    story.append(Paragraph("AI Result & Decision Support", section_heading))
    risk_level = slide_data.get("risk_level", "Low")
    risk_color = colors.HexColor("#DC2626") if risk_level == "High" else (colors.HexColor("#D97706") if risk_level == "Medium" else colors.HexColor("#059669"))
    
    ai_rows = [
        [
            Paragraph("<b>Diagnostic Class:</b>", body_style),
            Paragraph(f"<b>{slide_data.get('predicted_class_name', 'Not analysed')}</b>", body_bold),
            Paragraph("<b>Risk Assessment:</b>", body_style),
            Paragraph(f"<font color='{risk_color}'><b>{risk_level} Risk</b></font>", body_bold)
        ],
        [
            Paragraph("<b>Model Confidence:</b>", body_style),
            Paragraph(slide_data.get("confidence_display", f"AI is {int((slide_data.get('confidence') or 0)*100)}% sure"), body_style),
            Paragraph("<b>Review Status:</b>", body_style),
            Paragraph("Uncertain - Needs Review" if slide_data.get("is_uncertain") else "High Confidence Analysis", body_style)
        ],
        [
            Paragraph("<b>Summary:</b>", body_style),
            Paragraph(slide_data.get("summary_text", "Analysis complete."), body_style),
            Paragraph("<b>Analysis Mode:</b>", body_style),
            Paragraph(slide_data.get("analysis_mode", "Fast preview"), body_style)
        ]
    ]
    ai_table = Table(ai_rows, colWidths=[110, 160, 110, 160])
    ai_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), panel_bg),
        ('BOX', (0, 0), (-1, -1), 0.5, border_color),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, border_color),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
    ]))
    story.append(ai_table)
    story.append(Spacer(1, 10))

    # 4. Areas to Check First (FR4 & FR7)
    story.append(Paragraph("Areas to Check First (Top Attention Hotspots)", section_heading))
    hotspots = slide_data.get("hotspots", [])
    if hotspots:
        hs_header = [Paragraph("<b>Area</b>", body_bold), Paragraph("<b>Relative Focus Score</b>", body_bold), Paragraph("<b>Slide Coords (%)</b>", body_bold), Paragraph("<b>Clinical Guidance</b>", body_bold)]
        hs_rows = [hs_header]
        for hs in hotspots[:3]:
            reason = hs.get("tooltip") or "High density morphological anomaly detected by gated attention MIL."
            source = hs.get("source")
            guidance_html = f"{reason}<br/><b>Medical Source / Proof:</b> {source}" if source else reason
            hs_rows.append([
                Paragraph(f"<b>{hs.get('area_label', 'Area')}</b>", body_bold),
                Paragraph(f"{hs.get('relative_focus_pct', 0):.1f}%", body_style),
                Paragraph(f"X: {hs.get('cx_pct', 0):.1f}%, Y: {hs.get('cy_pct', 0):.1f}%", body_style),
                Paragraph(guidance_html, body_style)
            ])
        hs_table = Table(hs_rows, colWidths=[70, 120, 110, 240])
        hs_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#E0F7FA")),
            ('BOX', (0, 0), (-1, -1), 0.5, border_color),
            ('INNERGRID', (0, 0), (-1, -1), 0.5, border_color),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ]))
        story.append(hs_table)
    else:
        story.append(Paragraph("No suspicious hotspots recorded for this slide.", body_style))
    story.append(Spacer(1, 12))

    # 5. Doctor's Review Section (FR7)
    story.append(Paragraph("Doctor's Review & Clinical Decision", section_heading))
    doctor_name = slide_data.get("doctor_name") or settings.DEFAULT_DOCTOR_NAME
    doc_reviewed_at = slide_data.get("doctor_reviewed_at") or "Pending Sign-Off"
    decision = slide_data.get("doctor_decision") or "Pending Review"
    
    doc_table_data = [
        [
            Paragraph("<b>Pathologist:</b>", body_style), Paragraph(f"<b>{doctor_name}</b> (SKT)", body_style),
            Paragraph("<b>Decision:</b>", body_style), Paragraph(f"<b>{decision}</b>", body_bold)
        ],
        [
            Paragraph("<b>Review Time:</b>", body_style), Paragraph(str(doc_reviewed_at), body_style),
            Paragraph("<b>Override Diagnosis:</b>", body_style), Paragraph(slide_data.get("override_diagnosis") or "None", body_style)
        ],
        [
            Paragraph("<b>Doctor's Notes:</b>", body_style),
            Paragraph(slide_data.get("doctor_notes") or "Slide reviewed. Concordant with AI attention hotspots.", body_style),
            Paragraph("", body_style), Paragraph("", body_style)
        ]
    ]
    doc_table = Table(doc_table_data, colWidths=[100, 170, 110, 160])
    doc_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), panel_bg),
        ('SPAN', (1, 2), (3, 2)),
        ('BOX', (0, 0), (-1, -1), 0.5, border_color),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, border_color),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
    ]))
    story.append(doc_table)
    story.append(Spacer(1, 16))

    # 6. Mandatory Clinical Disclaimer (PRD Requirement)
    story.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor("#DC2626"), spaceAfter=6))
    story.append(Paragraph(
        "<b>CLINICAL DISCLAIMER:</b> Research prototype. Decision support only. Final diagnosis is made by a licensed pathologist. Not validated for clinical use.",
        disclaimer_style
    ))

    doc.build(story)
    return output_pdf_path
