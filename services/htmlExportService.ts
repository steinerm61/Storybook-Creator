import { StoryStructure } from "../types";

export const generateOfflineHTML = (story: StoryStructure, images: Record<number, string>) => {
  // Serialize data to be injected into the HTML
  const storyJson = JSON.stringify(story);
  const imagesJson = JSON.stringify(images);

  // Determine theme colors for the offline viewer based on style
  // (Simplified logic similar to BookView)
  const style = (story.visualStyle || '').toLowerCase();
  let bgClass = "bg-stone-900";
  let paperClass = "bg-[#fdfbf7]";
  if (style.includes('comic')) { bgClass = "bg-yellow-500"; }
  else if (style.includes('3d')) { bgClass = "bg-blue-900"; }
  
  const htmlContent = `
<!DOCTYPE html>
<html lang="de">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${story.title} - Magic Storybook</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <script>
      tailwind.config = {
        theme: {
          extend: {
            fontFamily: {
              serif: ['Merriweather', 'serif'],
              sans: ['Inter', 'sans-serif'],
            },
            boxShadow: {
              'book': '0 20px 50px -12px rgba(0, 0, 0, 0.5)',
            }
          }
        }
      }
    </script>
    <link href="https://fonts.googleapis.com/css2?family=Merriweather:ital,wght@0,300;0,400;0,700;1,400&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
    <style>
        body { overflow: hidden; height: 100vh; display: flex; flex-direction: column; }
        .paper-texture { background-image: url("data:image/svg+xml,%3Csvg width='100' height='100' viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100' height='100' filter='url(%23noise)' opacity='0.05'/%3E%3C/svg%3E"); }
        .drop-cap::first-letter { float: left; font-size: 3.5rem; line-height: 0.8; padding-top: 0.1em; padding-right: 0.1em; font-weight: bold; }
        .fade-in { animation: fadeIn 0.5s ease-in; }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
    </style>
</head>
<body class="${bgClass} text-stone-800 antialiased">

    <!-- Toolbar -->
    <div class="fixed top-4 right-4 z-50 flex gap-2">
        <button onclick="toggleFullScreen()" class="bg-white/90 hover:bg-white text-stone-800 px-4 py-2 rounded-full shadow-lg text-sm font-bold transition-all">
            Vollbild
        </button>
    </div>

    <!-- Main Content -->
    <div class="flex-1 flex items-center justify-center p-4 md:p-8">
        <div id="book-container" class="relative w-full max-w-6xl aspect-[3/2] md:aspect-[2/1] bg-stone-800 rounded-lg shadow-book flex transition-all duration-500 overflow-hidden">
            
            <!-- Left Page (Image) -->
            <div class="flex-1 relative overflow-hidden border-r border-stone-200/50 bg-stone-100 flex items-center justify-center p-6">
                <div class="relative w-full h-full border-4 border-white shadow-inner bg-white flex items-center justify-center overflow-hidden">
                    <img id="page-image" src="" class="w-full h-full object-cover fade-in" alt="Illustration">
                    <div id="image-placeholder" class="hidden text-stone-400 text-sm">Kein Bild</div>
                </div>
            </div>

            <!-- Right Page (Text) -->
            <div class="flex-1 relative ${paperClass} paper-texture flex flex-col p-8 md:p-12 overflow-y-auto">
                <div id="page-content" class="flex-1 flex flex-col justify-center fade-in">
                    <!-- Dynamic Content Injected Here -->
                </div>
                <div class="h-8 flex items-center justify-end mt-4">
                     <span id="page-number" class="font-serif text-stone-400 font-bold text-sm"></span>
                </div>
            </div>

            <!-- Spine Shadow -->
            <div class="absolute left-1/2 top-0 bottom-0 w-16 -ml-8 bg-gradient-to-r from-black/5 via-transparent to-black/10 pointer-events-none"></div>
        </div>
    </div>

    <!-- Navigation -->
    <div class="fixed bottom-8 left-0 right-0 flex justify-center gap-8 z-50">
        <button onclick="prevPage()" id="btn-prev" class="p-4 rounded-full bg-stone-800 text-amber-100 hover:bg-stone-700 shadow-xl border border-stone-600 disabled:opacity-30">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <button onclick="nextPage()" id="btn-next" class="p-4 rounded-full bg-stone-800 text-amber-100 hover:bg-stone-700 shadow-xl border border-stone-600 disabled:opacity-30">
             <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
        </button>
    </div>

    <script>
        // Data Injection
        const story = ${storyJson};
        const images = ${imagesJson};
        
        // State
        let currentPage = -1; // -1 = Cover, N = Back
        const totalPages = story.pages.length;

        // Elements
        const elImage = document.getElementById('page-image');
        const elPlaceholder = document.getElementById('image-placeholder');
        const elContent = document.getElementById('page-content');
        const elPageNum = document.getElementById('page-number');
        const btnPrev = document.getElementById('btn-prev');
        const btnNext = document.getElementById('btn-next');

        function render() {
            // Update Buttons
            btnPrev.disabled = currentPage === -1;
            btnNext.disabled = currentPage === totalPages;

            // 1. Render Image
            const imgData = images[currentPage];
            if (imgData) {
                elImage.src = imgData;
                elImage.style.display = 'block';
                elPlaceholder.style.display = 'none';
            } else {
                elImage.style.display = 'none';
                elPlaceholder.style.display = 'block';
            }

            // Special Case: Back Cover does not use the left image container in the same way strictly, 
            // but for simplicity in this offline viewer, we show the cover or last image if available, or just blank.
            if (currentPage === totalPages) {
                 elImage.style.display = 'none'; // Hide image on back cover
                 elPlaceholder.style.display = 'none'; 
            }

            // 2. Render Text/Content
            elContent.innerHTML = '';
            elContent.className = "flex-1 flex flex-col justify-center fade-in"; // Reset class
            
            if (currentPage === -1) {
                // COVER
                elContent.innerHTML = \`
                    <div class="text-center">
                        <div class="mb-8 text-amber-600 font-serif italic">Magic Storybook</div>
                        <h1 class="text-4xl md:text-5xl font-serif font-bold text-stone-900 mb-6 leading-tight">\${story.title}</h1>
                        <div class="w-24 h-1 bg-amber-500 mx-auto mb-8"></div>
                        <p class="text-xl text-stone-600 italic">Eine Geschichte für Dich</p>
                    </div>
                \`;
                elPageNum.textContent = "";
            } else if (currentPage === totalPages) {
                // BACK COVER
                elContent.innerHTML = \`
                    <div class="text-center">
                        <h2 class="text-3xl font-serif font-bold text-stone-800 mb-4">Ende</h2>
                        <p class="text-stone-600 mb-8">Wir hoffen, dir hat die Geschichte gefallen!</p>
                        <button onclick="location.reload()" class="bg-amber-600 text-white px-6 py-2 rounded-lg shadow hover:bg-amber-500">Nochmal lesen</button>
                    </div>
                \`;
                elPageNum.textContent = "";
            } else {
                // STORY PAGE
                const page = story.pages[currentPage];
                elContent.innerHTML = \`
                    <div class="prose prose-lg max-w-none">
                        <p class="font-sans text-stone-800 leading-relaxed text-xl drop-cap">\${page.text}</p>
                    </div>
                \`;
                elPageNum.textContent = \`Seite \${currentPage + 1}\`;
            }

            // Re-trigger animation
            void elContent.offsetWidth;
            void elImage.offsetWidth;
        }

        function nextPage() {
            if (currentPage < totalPages) {
                currentPage++;
                render();
            }
        }

        function prevPage() {
            if (currentPage > -1) {
                currentPage--;
                render();
            }
        }

        function toggleFullScreen() {
            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen();
            } else {
                if (document.exitFullscreen) {
                    document.exitFullscreen();
                }
            }
        }

        // Init
        render();

        // Keyboard support
        document.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight') nextPage();
            if (e.key === 'ArrowLeft') prevPage();
        });

    </script>
</body>
</html>
  `;

  return htmlContent;
};
