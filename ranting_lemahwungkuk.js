// ============================================
// GLOBAL VARIABLES
// ============================================
const formData = {
    nomer: '',
    bulan: '',
    tahun: '',
    nama_acara: '',
    hari_tanggal: '',
    waktu: '',
    tempat: ''
};

// Path gambar lokal
const imagePaths = {
    logo_nu: 'logo_nu.jpeg',
    cap_mwc: 'cap_mwc.jpeg',
    ttd_ketua: 'ttd_ketua.png',
    ttd_sekretaris: 'ttd_sekretaris.png'
};

// ============================================
// DOM ELEMENTS
// ============================================
const elements = {
    nomer: document.getElementById('nomer'),
    bulan: document.getElementById('bulan'),
    tahun: document.getElementById('tahun'),
    nama_acara: document.getElementById('nama_acara'),
    hari_tanggal: document.getElementById('hari_tanggal'),
    waktu: document.getElementById('waktu'),
    tempat: document.getElementById('tempat'),
    btnGenerate: document.getElementById('btnGenerate'),
    warningMessage: document.getElementById('warningMessage'),
    previewNomor: document.getElementById('preview-nomor'),
    previewBulan: document.getElementById('preview-bulan'),
    previewtahun: document.getElementById('preview-tahun'),
    previewWaktu: document.getElementById('preview-waktu')
};

// ============================================
// EVENT LISTENERS
// ============================================
function initEventListeners() {
    // Input change listeners
    Object.keys(formData).forEach(key => {
        const element = elements[key];
        if (element) {
            element.addEventListener('input', (e) => {
                handleInputChange(key, e.target.value);
            });
        }
    });

    // Generate button listener
    elements.btnGenerate.addEventListener('click', generatePDF);
}

// ============================================
// INPUT CHANGE HANDLER
// ============================================
function handleInputChange(fieldName, value) {
    formData[fieldName] = value;
    
    // Update preview text
    updatePreview();
    
    // Validate form
    validateForm();
}

// ============================================
// UPDATE PREVIEW TEXT
// ============================================
function updatePreview() {
    // Update nomor preview
    if (elements.previewNomor) {
        elements.previewNomor.textContent = formData.nomer || '___';
    }
    
    // Update bulan preview
    if (elements.previewBulan) {
        elements.previewBulan.textContent = formData.bulan || '___';
    }

    // Update tahun preview
    if (elements.previewtahun) {
        elements.previewtahun.textContent = formData.tahun || '___';
    }
    
    // Update waktu preview
    if (elements.previewWaktu) {
        elements.previewWaktu.textContent = formData.waktu || '___';
    }
}

// ============================================
// FORM VALIDATION
// ============================================
function validateForm() {
    const isValid = Object.values(formData).every(value => value.trim() !== '');
    
    // Enable/disable button
    elements.btnGenerate.disabled = !isValid;
    
    // Show/hide warning
    if (isValid) {
        elements.warningMessage.classList.add('hidden');
    } else {
        elements.warningMessage.classList.remove('hidden');
        elements.warningMessage.textContent = '* Mohon lengkapi semua field untuk generate PDF';
    }
    
    return isValid;
}

// ============================================
// GENERATE PDF FUNCTION
// ============================================
function generatePDF() {
    if (!validateForm()) {
        alert('Mohon lengkapi semua field terlebih dahulu!');
        return;
    }

    const fileName = `Surat_Undangan_${formData.nama_acara.replace(/\//g, '-')}_${formData.hari_tanggal.replace(/\//g, '-')}.pdf`;
    const htmlContent = generateHTMLContent(fileName);

    // Parse HTML content and extract styles + body so we can render it in an off-screen container
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlContent, 'text/html');
    const styles = Array.from(doc.querySelectorAll('style, link[rel="stylesheet"]')).map(n => n.outerHTML).join('\n');
    const bodyHtml = doc.body.innerHTML;

    // Create off-screen container (match A4 width and add page padding)
    const container = document.createElement('div');
    container.id = 'pdf-temp-container';
    container.style.position = 'fixed';
    container.style.left = '-9999px';
    container.style.top = '0';
    container.style.width = '210mm';
    container.style.background = 'white';
    // Add margins similar to print: 20mm top/bottom, 20mm left/right
    container.style.padding = '10mm 15mm';
    container.style.boxSizing = 'border-box';
    container.style.overflow = 'visible';
    container.innerHTML = styles + bodyHtml;
    document.body.appendChild(container);

    // Wait for all images inside the container to load
    const imgs = Array.from(container.querySelectorAll('img'));
    const imgPromises = imgs.map(img => {
        return new Promise(resolve => {
            if (img.complete && img.naturalWidth !== 0) {
                resolve();
            } else {
                img.onload = img.onerror = () => resolve();
            }
        });
    });

    Promise.all(imgPromises).then(() => {
        // Use html2canvas to render the container
        const scale = 2; // increase for better quality
        html2canvas(container, { scale: scale, useCORS: true, backgroundColor: '#ffffff' }).then(canvas => {
            // Prepare jsPDF
            let PDFConstructor = null;
            if (window.jspdf && window.jspdf.jsPDF) {
                PDFConstructor = window.jspdf.jsPDF;
            } else if (window.jsPDF) {
                PDFConstructor = window.jsPDF;
            } else {
                alert('jsPDF library tidak ditemukan. Pastikan script jsPDF dimuat.');
                document.body.removeChild(container);
                return;
            }

            const pdf = new PDFConstructor('p', 'mm', 'a4');
            const imgData = canvas.toDataURL('image/jpeg', 1.0);
            const imgProps = pdf.getImageProperties(imgData);
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

            let heightLeft = pdfHeight;
            let position = 0;

            pdf.addImage(imgData, 'JPEG', 0, position, pdfWidth, pdfHeight);
            heightLeft -= pdf.internal.pageSize.getHeight();

            while (heightLeft > 0) {
                position = position - pdf.internal.pageSize.getHeight();
                pdf.addPage();
                pdf.addImage(imgData, 'JPEG', 0, position, pdfWidth, pdfHeight);
                heightLeft -= pdf.internal.pageSize.getHeight();
            }

            pdf.save(fileName);
            // Clean up
            setTimeout(() => {
                if (container && container.parentNode) container.parentNode.removeChild(container);
            }, 500);
        }).catch(err => {
            alert('Gagal membuat PDF: ' + err);
            if (container && container.parentNode) container.parentNode.removeChild(container);
        });
    }).catch(() => {
        alert('Gagal memuat gambar untuk PDF.');
        if (container && container.parentNode) container.parentNode.removeChild(container);
    });
}

// ============================================
// GENERATE HTML CONTENT
// ============================================
function generateHTMLContent(fileName) {
    return `
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${fileName}</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        @page {
            size: A4;
            
        }
        
        @media print {
            body {
                margin: 2cm;
                padding: 1cm 1.5cm;
            }
        }
        
        body {
            font-family: 'Times New Roman', Times, serif;
            font-size: 12pt;
            line-height: 1.4;
            color: #000;
            padding: 1cm 1.5cm;
            width: 100%;
        }
        
        .header {
            display: flex;
            align-items: flex-start;
            gap: 0.6cm;
            margin-bottom: 0.1cm;
            border-bottom: 2px solid #000;
            padding-bottom: 0.15cm;
        }
        
        .header img {
            width: 4cm;
            height: 3cm;
            object-fit: contain;
            flex-shrink: 0;
        }
        
        .header-text {
            flex: 1;
            text-align: center;
        }
        
        .header-text h1 {
            font-size: 16pt;
            font-weight: bold;
            line-height: 1.2;
            margin: 0;
            text-transform: uppercase;
        }
        
        .header-text .alamat {
            font-size: 7.5pt;
            font-style: italic;
            margin-top: 0.05cm;
            line-height: 1.1;
        }
        
        .nomor-surat {
            margin: 0.25cm 0;
        }
        
        .nomor-surat p {
            margin: 0.08cm 0;
            font-size: 12pt;
            line-height: 1.2;
        }
        
        .kepada {
            margin: 0.3cm 0;
        }
        
        .kepada-title {
            margin-bottom: 0.1cm;
        }
        
        .kepada ol {
            margin: 0.1cm 0 0.1cm 1cm;
            padding-left: 0;
        }
        
        .kepada li {
            margin: 0.05cm 0;
            font-size: 12pt;
            line-height: 1.3;
        }
        
        .kepada-tempat {
            font-weight: normal;
            margin-top: 0.05cm;
        }
        .paragraf {
            font-weight: normal;
            margin-top: 0.05cm;
        }
        
        .content {
            margin: 0.25cm 0;
            text-align: justify;
            font-size: 12pt;
            line-height: 1.4;
        }
        
        .content p {
            margin: 0.1cm 0;
            text-indent: 0.6cm;
        }
        
        .detail {
            margin: 0.25cm 0;
        }
        
        .detail p {
            margin: 0.08cm 0;
            font-size: 12pt;
            line-height: 1.3;
        }
        
        .penutup {
            margin: 0.25cm 0;
            text-align: justify;
            font-size: 12pt;
            line-height: 1.4;
        }
        
        .penutup p {
            margin: 0.1cm 0;
            text-indent: 0.6cm;
        }
        
        .ttd {
            margin-top: 0.5cm;
            text-align: center;
        }
        
        .ttd-header {
            margin-bottom: 0.25cm;
            font-size: 12pt;
            line-height: 1.2;
        }
        
        .ttd-container {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-top: 0.25cm;
            position: relative;
        }
        
        .ttd-box {
            flex: 1;
            text-align: center;
            font-size: 12pt;
        }
        
        .ttd-box .jabatan {
            margin-bottom: 0.5cm;
            font-size: 12pt;
        }
        
        .ttd-box img {
            max-width: 4cm;
            max-height: 3cm;
            object-fit: contain;
            margin: 0.05cm 0;
        }
        
        .ttd-box .nama {
            font-weight: bold;
            text-decoration: underline;
            font-size: 12pt;
            margin-top: 0.02cm;
        }
        
        .cap {
            position: absolute;
            width: 3.5cm;
            height: 3.5cm;
            left: 50%;
            top: 50%;
            transform: translate(-50%, -50%);
            opacity: 0.4;
            object-fit: contain;
        }
    </style>
</head>
<body>
    <!-- Header -->
    <div class="header">
        <img src="${imagePaths.logo_nu}" alt="Logo">
        <div class="header-text">
            <h1>PENGURUS RANTING NAHDLATUL ULAMA</h1>
            <h1>KELURAHAN LEMAHWUNGKUK <P>KECAMATAN LEMAHWUNGKUK</P></h1>
            <h1>KOTA CIREBON</h1>
            <div class="alamat">Sekretariat Jl. Pesayidan No. 20 A Telp. 0231-221692 Kota Cirebon 45114</div>
        </div>
    </div>
    
    <!-- Nomor Surat -->
    <div class="nomor-surat">
        <p>Nomor    : ${formData.nomer}/RANTING-LEMAHWUNGKUK/${formData.bulan}/${formData.tahun}</p>
        <p>Lampiran : -</p>
        <p>Perihal  : Undangan</p>
    </div>
    
    <!-- Kepada -->
    <div class="kepada">
        <p class="kepada-title">Kepada Yth</p>
        <ol>
            <li>Pengurus MWC NU Kecamatan Lemahwungkuk</li>
            <li>Pengurus Ranting NU se Kecamatan Lemahwungkuk</li>
            <li>Warga Nahdliyin</li>
        </ol>
        <p class="kepada-tempat">Di tempat</p>
    </div>
    
    <!-- Content -->
    <div class="content">
        <p class="kepada-tempat">Assalamu'alaikum wr wb</p>
        <p>Salam silaturahim kami haturkan dengan iringan do'a semoga kita semua senantiasa mendapatkan limpahan rahmat, taufik dan hidayah dari Allah SWT.</p>
        <p>Sehubungan akan diadakan acara ,${formData.nama_acara}, kami pengurus MWC NU Kecamatan Lemahwungkuk mengundang bapak/ibu/saudara/i untuk berkenan hadir dalam acara tersebut, yang insya Allah akan diselenggarakan pada:</p>
    </div>
    <p></p>
    <!-- Detail Acara -->
    <div class="detail">
        <p>Hari, Tanggal : ${formData.hari_tanggal}</p>
        <p>Waktu : Pukul ${formData.waktu} WIB s/d Selesai</p>
        <p>Tempat : ${formData.tempat}</p>
    </div>
    <p></p>
    
    <!-- Penutup -->
    <div class="penutup">
        <p>Demikian undangan ini kami sampaikan atas perhatian dan kehadirannya kami ucapkan terima kasih.</p>
        <br>Wallahul muwaffiq ilaa aqwamit thoriiq<br>Wassalamu alaikum wr wb</br></br>
    </div>
    
    <!-- Tanda Tangan -->
    <div class="ttd">
        <div class="ttd-header">
            <p>Pengurus Ranting Nahdlatul Ulama</p>
            <p>Kelurahan Lemahwungkuk</p>
        </div>
        <div class="ttd-container">
            <div class="ttd-box">
                <p class="jabatan">Ketua,</p>
                <img src="${imagePaths.ttd_ketua}" alt="TTD Ketua">
                <p class="nama">Dodi Subkhi S.Hum</p>
            </div>
            <img src="${imagePaths.cap_mwc}" alt="Cap" class="cap">
            <div class="ttd-box">
                <p class="jabatan">Sekretaris,</p>
                <img src="${imagePaths.ttd_sekretaris}" alt="TTD Sekretaris">
                <p class="nama">Muhammad Muzakki</p>
            </div>
        </div>
    </div>
</body>
</html>
    `;
}


// ============================================
// INITIALIZE APPLICATION
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    initEventListeners();
    validateForm(); // Initial validation
});