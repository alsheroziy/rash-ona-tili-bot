const PDFDocument = require("pdfkit");

class PDFGenerator {
  static async generateTestResultsPDF(testResults, testInfo) {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({
          size: "A4",
          margins: {
            top: 50,
            bottom: 50,
            left: 50,
            right: 50,
          },
          autoFirstPage: true,
        });

        // Set encoding for better Unicode support
        doc.info.Title = "Test Natijalari";
        doc.info.Author = "Test Bot";
        doc.info.Subject = "Test natijalari";

        // Create buffer chunks array
        const chunks = [];

        // Collect PDF data in chunks
        doc.on("data", (chunk) => {
          chunks.push(chunk);
        });

        doc.on("end", () => {
          // Combine all chunks into a single buffer
          const pdfBuffer = Buffer.concat(chunks);
          resolve({ pdfBuffer });
        });

        // Main title
        doc
          .fontSize(18)
          .font("Helvetica-Bold")
          .text("TEST BOT ORQALI O'TKAZILGAN IMTIHONDA TALABGORLARNING RASH MODELI BO'YICHA TEKSHIRILGAN TEST NATIJALARI", {
            align: "center",
          });

        doc.moveDown(1);

        // Table headers
        const tableTop = doc.y;
        const colWidths = [50, 250, 80, 80, 80];
        const tableWidth = 540;
        const pageWidth = 595;
        const tableStartX = (pageWidth - tableWidth) / 2; // Markazga joylash
        const colX = [tableStartX, tableStartX + 50, tableStartX + 300, tableStartX + 380, tableStartX + 460];

        // Draw table borders
        doc.rect(tableStartX, tableTop, tableWidth, 25).stroke();

        // Header text
        doc
          .fontSize(9)
          .font("Helvetica-Bold")
          .text("№", colX[0], tableTop + 5, {
            width: colWidths[0],
            align: "center",
          })
          .text("Ism va familiya", colX[1], tableTop + 5, {
            width: colWidths[1],
            align: "center",
          })
          .text("To'g'ri", colX[2], tableTop + 5, {
            width: colWidths[2],
            align: "center",
          })
          .text("Ball", colX[3], tableTop + 5, {
            width: colWidths[3],
            align: "center",
          })
          .text("Daraja", colX[4], tableTop + 5, {
            width: colWidths[4],
            align: "center",
          });

        // Vertical lines
        doc
          .moveTo(colX[1], tableTop)
          .lineTo(colX[1], tableTop + 25)
          .stroke();
        doc
          .moveTo(colX[2], tableTop)
          .lineTo(colX[2], tableTop + 25)
          .stroke();
        doc
          .moveTo(colX[3], tableTop)
          .lineTo(colX[3], tableTop + 25)
          .stroke();
        doc
          .moveTo(colX[4], tableTop)
          .lineTo(colX[4], tableTop + 25)
          .stroke();

        // Data rows
        let currentY = tableTop + 25;
        doc.fontSize(10).font("Helvetica");

        testResults.forEach((result, index) => {
          // Check if we need a new page
          if (currentY > 700) {
            doc.addPage();
            currentY = 50;
          }

          // Calculate row height based on name length
          const nameLength = result.userName.length;
          const rowHeight = nameLength > 20 ? 30 : 20; // Uzun ismlar uchun qator balandligini oshirish

          // Row background
          doc.rect(tableStartX, currentY, tableWidth, rowHeight).stroke();

          // Row data
          doc.text((index + 1).toString(), colX[0], currentY + 5, {
            width: colWidths[0],
            align: "center",
          });

          // Uzun ismlar uchun qator balandligini oshirish
          const nameY = rowHeight === 30 ? currentY + 8 : currentY + 5;
          
          // Ismni to'liq yozish, 3 ta nuqta qo'shmasdan
          doc.text(result.userName, colX[1], nameY, {
            width: colWidths[1],
            align: "left",
          });

          // Boshqa ustunlar uchun ham mos Y pozitsiyasini ishlatish
          const dataY = rowHeight === 30 ? currentY + 8 : currentY + 5;
          
          doc.text(result.testsTaken.toString(), colX[2], dataY, {
            width: colWidths[2],
            align: "center",
          });
          doc.text(result.averageScore.toString(), colX[3], dataY, {
            width: colWidths[3],
            align: "center",
          });
          doc.text(result.bestGrade, colX[4], dataY, {
            width: colWidths[4],
            align: "center",
          });

          // Vertical lines - qator balandligiga mos ravishda
          doc
            .moveTo(colX[1], currentY)
            .lineTo(colX[1], currentY + rowHeight)
            .stroke();
          doc
            .moveTo(colX[2], currentY)
            .lineTo(colX[2], currentY + rowHeight)
            .stroke();
          doc
            .moveTo(colX[3], currentY)
            .lineTo(colX[3], currentY + rowHeight)
            .stroke();
          doc
            .moveTo(colX[4], currentY)
            .lineTo(colX[4], currentY + rowHeight)
            .stroke();

          currentY += rowHeight;
        });

        // Footer
        doc.moveDown(2);
        doc
          .fontSize(10)
          .font("Helvetica")
          .text(`Jami: ${testResults.length} ta`, {
            align: "right",
          });

        doc.end();

        doc.on("error", (error) => {
          reject(error);
        });
      } catch (error) {
        reject(error);
      }
    });
  }
}

module.exports = PDFGenerator;
