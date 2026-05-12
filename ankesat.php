<!DOCTYPE html>
<html lang="sq">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Ankesat - MBROJTJA</title>
    <link rel="stylesheet" href="styles.css">
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800;900&display=swap" rel="stylesheet">
    <script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>
</head>
<body data-page="complaint">
    <header>
        <div class="container header-content">
            <div class="brand">
                <div class="logo-box">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                </div>
                <div class="brand-text">
                    <h1>Menaxhimi i Qenve Endacakë</h1>
                    <p>Platforma Kombëtare e Sigurisë</p>
                </div>
            </div>
            <nav>
                <ul>
                    <li><a href="index.php">Ballina</a></li>
                    <li><a href="kerkesat.php">Kërkesat</a></li>
                    <li><a href="ankesat.php" class="active">Ankesat</a></li>
                    <li><a href="komunikimi.php" target="_blank" rel="noopener noreferrer">Komunikimi</a></li>
                </ul>
            </nav>
            <div class="cta-group">
                <button class="theme-toggle" id="themeToggle" title="Ndrysho Temën">
                    <span id="themeIcon"></span>
                </button>
            </div>
        </div>
    </header>

    <main class="container">
        <div class="grid-main">
            <div style="display: flex; flex-direction: column; gap: 2rem;">
                <div class="card">
                    <div style="margin-bottom: 2rem;">
                        <span class="badge" style="background: #fef2f2; color: #dc2626; border-color: #fee2e2;">Përgjegjësia Zyrtare</span>
                        <h2 style="font-size: 2.25rem; font-weight: 900; margin-top: 1rem;">Ankesë për Neglizhencë</h2>
                        <p style="color: #64748b; margin-top: 0.5rem; font-weight: 500;">Dërgoni ankesë nëse komuna juaj nuk ka ndërmarrë masa pas raportimeve tuaja.</p>
                    </div>

                    <form id="reportForm" class="form-container">
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
                            <div class="form-group">
                                <label>Komuna</label>
                                <select id="municipality" required>
                                    <option value="">Zgjidhni komunën...</option>
                                    <option value="Gjilan">Gjilan</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label>Fshati/Lagjja (Opsionale)</label>
                                <div style="display: flex; gap: 0.5rem; margin-bottom: 0.5rem;">
                                    <button type="button" id="modeFshatBtn" class="btn btn-primary" style="padding: 0.45rem 0.8rem;">Fshat</button>
                                    <button type="button" id="modeLagjjaBtn" class="btn btn-ghost" style="padding: 0.45rem 0.8rem;">Lagjja</button>
                                </div>
                                <select id="villageSelect" style="display: block;">
                                    <option value="">Zgjidhni fshatin e Gjilanit...</option>
                                </select>
                                <input type="text" id="lagjjaInput" placeholder="Shkruani lagjen tuaj..." style="display: none; margin-top: 0.5rem;">
                                <input type="hidden" id="village">
                            </div>
                        </div>

                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
                            <div class="form-group">
                                <label>Data e Neglizhencës</label>
                                <input type="date" id="eventDate" required>
                            </div>
                        </div>

                        <div class="form-group">
                            <label>Përshkrimi i Incidentit / Neglizhencës</label>
                            <textarea id="content" placeholder="Shpjegoni me detaje arsyen e ankesës..." rows="5" required></textarea>
                        </div>
                        <button type="submit" class="btn btn-danger" style="width: 100%; justify-content: center; padding: 1rem;">Dërgo Ankesën</button>
                    </form>
                </div>

                <div id="reportsArchive">
                    <h3 style="font-size: 1.5rem; font-weight: 800; margin-bottom: 1.5rem;">Arkiva e Ankesave</h3>
                    <div id="reportsList" class="list-container"></div>
                </div>
            </div>

            <aside>
                <div class="card" style="background: #fef2f2; border-color: #fee2e2;">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2" style="margin-bottom: 1rem;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                    <h3 style="color: #991b1b;">E drejta juaj</h3>
                    <p style="font-size: 0.85rem; color: #dc2626; font-weight: 600; margin-top: 5px;">Secili qytetar ka të drejtë të kërkojë kompensim dhe siguri nga organet komunale.</p>
                </div>
            </aside>
        </div>
    </main>

    <!-- Modal -->
    <div id="detailModal" class="modal">
        <div class="modal-content">
            <span class="close-modal">&times;</span>
            <div id="modalTypeBadge" class="type-tag" style="display: inline-block; margin-bottom: 1rem;"></div>
            <h2 id="modalTitle" style="font-weight: 900; margin-bottom: 0.5rem;"></h2>
            <p id="modalDate" style="font-size: 0.75rem; color: #94a3b8; font-weight: 700; margin-bottom: 1.5rem;"></p>
            <div id="modalBody" style="background: #f8fafc; padding: 1.5rem; border-radius: 12px; font-style: italic; color: #334155; margin-bottom: 2rem; white-space: pre-wrap;"></div>
            <div class="cta-group" style="justify-content: flex-end;">
                <button id="downloadPdfBtn" class="btn btn-ghost">Shkarko PDF</button>
                <button id="deleteReportBtn" class="btn btn-danger">Fshije</button>
            </div>
        </div>
    </div>

    <footer>
        <div class="container footer-content">
            <p>© 2026 Menaxhimi i Qenve Endacakë - REPUBLIKA E KOSOVËS. TË GJITHA TË DREJTAT E REZERVUARA.</p>
            <div class="footer-links">
                <a href="#">Termat</a>
                <a href="#">Privatësia</a>
                <a href="#">Partnerët</a>
            </div>
        </div>
    </footer>

    <script src="script.js"></script>
</body>
</html>
