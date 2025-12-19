import { jsPDF } from "jspdf";
import { StoryStructure } from "../types";

export const generatePDF = (story: StoryStructure, images: Record<number, string>) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;

  // --- COVER PAGE ---
  // Determine background color based on style
  const style = (story.visualStyle || '').toLowerCase();
  let r=40, g=30, b=20; // Default dark brown
  let textColor = [255, 200, 100]; // Amber

  if (style.includes('comic') || style.includes('cartoon')) {
    r=250; g=204; b=21; // Yellow
    textColor = [0, 0, 0]; // Black
  } else if (style.includes('aquarell') || style.includes('wasser')) {
    r=253; g=251; b=247; // Paper
    textColor = [50, 50, 70]; // Slate
  } else if (style.includes('3d') || style.includes('render') || style.includes('pixar')) {
    r=30; g=60; b=180; // Blueish
    textColor = [255, 255, 255]; // White
  } else if (style.includes('pixel')) {
    r=15; g=23; b=42; // Dark Slate
    textColor = [74, 222, 128]; // Green
  }

  doc.setFillColor(r, g, b);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // Title
  doc.setTextColor(textColor[0], textColor[1], textColor[2]);
  doc.setFont("times", style.includes('comic') ? "bold" : "bold");
  doc.setFontSize(28);
  
  const titleLines = doc.splitTextToSize(story.title, pageWidth - (margin * 2));
  doc.text(titleLines, pageWidth / 2, 50, { align: "center" });

  // Cover Image
  if (images[-1]) {
    try {
      const imgSize = 120;
      const xPos = (pageWidth - imgSize) / 2;
      doc.addImage(images[-1], "JPEG", xPos, 80, imgSize, imgSize);
    } catch (e) {
      console.error("Could not add cover image to PDF", e);
    }
  }

  doc.setFontSize(14);
  doc.setFont("times", "italic");
  // Use same text color for footer, maybe slightly transparent logic (not supported in simple setTextColor) so just use same
  doc.setTextColor(textColor[0], textColor[1], textColor[2]);
  doc.text("Magic Storybook", pageWidth / 2, pageHeight - 30, { align: "center" });


  // --- STORY PAGES ---
  story.pages.forEach((page, index) => {
    doc.addPage();
    doc.setFillColor(253, 251, 247); // Paper color
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
    doc.setTextColor(45, 42, 38); // Ink color

    // Image (Top)
    let textStartY = margin + 20;
    
    if (images[index]) {
      try {
        const imgSize = 130;
        const xPos = (pageWidth - imgSize) / 2;
        doc.addImage(images[index], "JPEG", xPos, margin, imgSize, imgSize);
        textStartY = margin + imgSize + 15;
      } catch (e) {
        console.error(`Could not add image for page ${index}`, e);
      }
    }

    // Text (Bottom)
    doc.setFont("times", "normal");
    doc.setFontSize(14);
    const splitText = doc.splitTextToSize(page.text, pageWidth - (margin * 2));
    doc.text(splitText, margin, textStartY);

    // Page Number
    doc.setFontSize(10);
    doc.setTextColor(150, 150, 150);
    doc.text(`Seite ${page.pageNumber}`, pageWidth - margin, pageHeight - margin, { align: "right" });
  });

  // --- BACK COVER ---
  doc.addPage();
  doc.setFillColor(r, g, b); // Match cover
  doc.rect(0, 0, pageWidth, pageHeight, 'F');
  
  doc.setTextColor(textColor[0], textColor[1], textColor[2]);
  doc.setFont("times", "bold");
  doc.setFontSize(24);
  doc.text("Ende", pageWidth / 2, pageHeight / 2, { align: "center" });

  // Save
  const safeFilename = story.title.replace(/[^a-z0-9]/gi, '_').toLowerCase() || "story";
  doc.save(`${safeFilename}.pdf`);
};