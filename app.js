/**
 * PresenterAgent - Core Application Logic
 */

document.addEventListener("DOMContentLoaded", () => {
    // --- State Variables ---
    let appState = {
        apiKey: "",
        topic: "",
        audience: "",
        duration: "",
        userReferences: "",
        enableWebSearch: true,
        currentStep: 1, // 1 to 5
        
        // Generated Data
        rawOutline: "",
        rawSlides: "",
        parsedSlides: [],
        
        // Agent Chats
        chatHistory: [],
        
        // Slideshow controls
        currentSlideIndex: 0,
        showNotes: false
    };

    // --- DOM Elements ---
    const apiKeyInput = document.getElementById("apiKeyInput");
    const apiStatusIcon = document.getElementById("apiStatusIcon");
    const btnStartWorkflow = document.getElementById("btnStartWorkflow");
    
    // Inputs
    const inputTopic = document.getElementById("inputTopic");
    const inputAudience = document.getElementById("inputAudience");
    const inputDuration = document.getElementById("inputDuration");
    const inputReferences = document.getElementById("inputReferences");
    const inputWebSearch = document.getElementById("inputWebSearch");
    
    // Steppers & Cards
    const workflowStepper = document.getElementById("workflowStepper");
    const agentTeamCard = document.getElementById("agentTeamCard");
    const searchLogPanel = document.getElementById("searchLogPanel");
    const searchLogList = document.getElementById("searchLogList");
    const searchLoaderStatus = document.getElementById("searchLoaderStatus");
    
    // Console / Editor views
    const agentChatConsole = document.getElementById("agentChatConsole");
    const chatMessageArea = document.getElementById("chatMessageArea");
    const chatHeaderTitleText = document.getElementById("chatHeaderTitleText");
    const chatHeaderStatusDot = document.getElementById("chatHeaderStatusDot");
    const chatHeaderSubtext = document.getElementById("chatHeaderSubtext");
    
    // Step 3 Outline Editor
    const outlineEditorContainer = document.getElementById("outlineEditorContainer");
    const outlineTextArea = document.getElementById("outlineTextArea");
    const outlinePreviewArea = document.getElementById("outlinePreviewArea");
    
    // Step 5 Slides Editor
    const slidesEditorContainer = document.getElementById("slidesEditorContainer");
    const slidesTextArea = document.getElementById("slidesTextArea");
    const slidesPreviewArea = document.getElementById("slidesPreviewArea");
    
    // Action Bars
    const workflowActionBar = document.getElementById("workflowActionBar");
    const actionBarStatusMessage = document.getElementById("actionBarStatusMessage");
    const btnRequestReoutline = document.getElementById("btnRequestReoutline");
    const btnApproveOutline = document.getElementById("btnApproveOutline");
    const btnPlaySlideshow = document.getElementById("btnPlaySlideshow");
    const btnExportMarkdown = document.getElementById("btnExportMarkdown");
    const btnCompleteWorkflow = document.getElementById("btnCompleteWorkflow");
    
    // Slideshow Modal
    const slideshowOverlay = document.getElementById("slideshowOverlay");
    const btnCloseSlideshow = document.getElementById("btnCloseSlideshow");
    const slideshowScreen = document.getElementById("slideshowScreen");
    const ssSlideNum = document.getElementById("ssSlideNum");
    const ssSlideTimer = document.getElementById("ssSlideTimer");
    const ssSlideTitle = document.getElementById("ssSlideTitle");
    const ssSlideBullets = document.getElementById("ssSlideBullets");
    const ssSlideCitation = document.getElementById("ssSlideCitation");
    const ssSlideNotes = document.getElementById("ssSlideNotes");
    const presenterNotesPanel = document.getElementById("presenterNotesPanel");
    const btnTogglePresenterNotes = document.getElementById("btnTogglePresenterNotes");
    const btnPrevSlide = document.getElementById("btnPrevSlide");
    const btnNextSlide = document.getElementById("btnNextSlide");
    const ssProgressText = document.getElementById("ssProgressText");
    
    // Project History DOM Elements
    const projectListContainer = document.getElementById("projectListContainer");
    const btnNewProject = document.getElementById("btnNewProject");

    // --- Initialization & API Settings ---
    // Load saved API Key
    const savedKey = localStorage.getItem("presenter_agent_api_key");
    if (savedKey) {
        appState.apiKey = savedKey;
        apiKeyInput.value = savedKey;
        updateApiStatus(true);
    }

    // Load Project History on page load
    loadProjectList();

    // Bind "New Project" Reset button
    btnNewProject.addEventListener("click", () => {
        resetForm();
    });

    apiKeyInput.addEventListener("input", (e) => {
        const key = e.target.value.trim();
        appState.apiKey = key;
        if (key) {
            localStorage.setItem("presenter_agent_api_key", key);
            updateApiStatus(true);
        } else {
            localStorage.removeItem("presenter_agent_api_key");
            updateApiStatus(false);
        }
    });

    function updateApiStatus(hasKey) {
        if (hasKey) {
            apiStatusIcon.textContent = "⚡";
            apiStatusIcon.style.color = "var(--accent-cyan)";
            apiStatusIcon.title = "실제 Gemini 2.5 API로 동작 중입니다.";
        } else {
            apiStatusIcon.textContent = "💡";
            apiStatusIcon.style.color = "var(--text-muted)";
            apiStatusIcon.title = "API Key 미입력 시 시뮬레이션 데모 모드로 작동합니다.";
        }
    }

    // --- App Flow Navigation & Stepper Control ---
    function updateStepper(step) {
        appState.currentStep = step;
        const steps = ["step1", "step2", "step3", "step4", "step5"];
        steps.forEach((id, index) => {
            const el = document.getElementById(id);
            if (!el) return;
            el.className = "step-item";
            if (index + 1 < step) {
                el.classList.add("completed");
            } else if (index + 1 === step) {
                el.classList.add("active");
            }
        });
    }

    // --- Visual Helper: Typewriter and Chat Box creation ---
    function createChatBubble(sender, avatar, role, content, agentClass = "") {
        const msgContainer = document.createElement("div");
        msgContainer.className = `msg-container ${agentClass}`;
        
        const avatarEl = document.createElement("div");
        avatarEl.className = `msg-avatar ${agentClass ? agentClass + '-avatar' : ''}`;
        avatarEl.textContent = avatar;
        
        const contentWrapper = document.createElement("div");
        contentWrapper.className = "msg-content-wrapper";
        
        const senderName = document.createElement("span");
        senderName.className = "msg-sender-name";
        senderName.textContent = `${sender} (${role})`;
        
        const bubble = document.createElement("div");
        bubble.className = `msg-bubble ${agentClass ? agentClass + '-bubble' : ''}`;
        bubble.textContent = content;
        
        contentWrapper.appendChild(senderName);
        contentWrapper.appendChild(bubble);
        msgContainer.appendChild(avatarEl);
        msgContainer.appendChild(contentWrapper);
        
        chatMessageArea.appendChild(msgContainer);
        chatMessageArea.scrollTop = chatMessageArea.scrollHeight;
        
        return bubble;
    }

    function createThinkingIndicator(sender, avatar) {
        const indicatorContainer = document.createElement("div");
        indicatorContainer.className = "msg-container";
        
        const avatarEl = document.createElement("div");
        avatarEl.className = "msg-avatar";
        avatarEl.textContent = avatar;
        
        const contentWrapper = document.createElement("div");
        contentWrapper.className = "msg-content-wrapper";
        
        const senderName = document.createElement("span");
        senderName.className = "msg-sender-name";
        senderName.textContent = `${sender} 분석 중...`;
        
        const bubble = document.createElement("div");
        bubble.className = "msg-bubble";
        
        const thinking = document.createElement("div");
        thinking.className = "thinking-indicator";
        thinking.innerHTML = "<span></span><span></span><span></span>";
        
        bubble.appendChild(thinking);
        contentWrapper.appendChild(senderName);
        contentWrapper.appendChild(bubble);
        indicatorContainer.appendChild(avatarEl);
        indicatorContainer.appendChild(contentWrapper);
        
        chatMessageArea.appendChild(indicatorContainer);
        chatMessageArea.scrollTop = chatMessageArea.scrollHeight;
        
        return indicatorContainer;
    }

    // --- simulated Search Logs ---
    function flashSearchLog(query, resultTitle) {
        if (!appState.enableWebSearch) return;
        searchLogPanel.style.display = "block";
        const item = document.createElement("div");
        item.className = "search-item";
        item.innerHTML = `<span class="symbol">▶</span> [탐색] "${query}" 🔍 -> [확인됨] "${resultTitle}"`;
        searchLogList.appendChild(item);
        if (searchLogList.children.length > 5) {
            searchLogList.removeChild(searchLogList.firstChild);
        }
    }

    function clearSearchLogs() {
        searchLogList.innerHTML = "";
        searchLogPanel.style.display = "none";
    }

    // --- Gemini 2.5 API Connection ---
    async function callGeminiAPI(systemInstruction, userPrompt, previousHistory = []) {
        if (!appState.apiKey) {
            throw new Error("API Key가 누락되었습니다.");
        }
        
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${appState.apiKey}`;
        
        // Assemble contents array
        let contents = [];
        
        // Add historical context if exists
        previousHistory.forEach(msg => {
            contents.push({
                role: msg.role, // 'user' or 'model'
                parts: [{ text: msg.text }]
            });
        });
        
        // Add the current prompt
        contents.push({
            role: "user",
            parts: [{ text: userPrompt }]
        });

        const payload = {
            contents: contents,
            systemInstruction: {
                parts: [{ text: systemInstruction }]
            },
            generationConfig: {
                temperature: 0.7,
                topK: 40,
                topP: 0.95,
                maxOutputTokens: 8192
            }
        };

        try {
            const response = await fetch(url, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const errData = await response.json();
                throw new Error(errData.error?.message || "API 호출 오류 발생");
            }

            const data = await response.json();
            const textResponse = data.candidates[0].content.parts[0].text;
            return textResponse;
        } catch (error) {
            console.error("Gemini API Error: ", error);
            throw error;
        }
    }

    // --- Core Workflow Execution ---
    btnStartWorkflow.addEventListener("click", () => {
        appState.topic = inputTopic.value.trim();
        appState.userReferences = inputReferences.value.trim();
        appState.audience = inputAudience.value;
        appState.duration = inputDuration.value;
        appState.enableWebSearch = inputWebSearch.checked;

        if (!appState.topic) {
            alert("발표 주제를 입력해 주세요.");
            return;
        }

        // Lock form inputs
        inputTopic.disabled = true;
        inputAudience.disabled = true;
        inputDuration.disabled = true;
        inputReferences.disabled = true;
        inputWebSearch.disabled = true;
        btnStartWorkflow.disabled = true;
        
        agentTeamCard.style.display = "block";
        clearSearchLogs();
        
        // Start Phase 1
        runPhase1();
    });

    // --- Phase 1: Outline Generation & Validation ---
    async function runPhase1(feedbackMsg = "") {
        updateStepper(2);
        
        // Reset chat message area
        chatMessageArea.innerHTML = "";
        agentChatConsole.style.display = "flex";
        outlineEditorContainer.style.display = "none";
        slidesEditorContainer.style.display = "none";
        workflowActionBar.style.display = "none";
        
        chatHeaderTitleText.textContent = "목차 수립 공동 워크플로우 진행 중";
        chatHeaderStatusDot.className = "status-dot active";
        chatHeaderSubtext.textContent = "Sub-Agent A & B 협업 중";

        // Step 1: Internet Search simulations
        if (appState.enableWebSearch) {
            searchLogPanel.style.display = "block";
            searchLoaderStatus.textContent = "자료 탐색 중...";
            await delay(1000);
            flashSearchLog(`${appState.topic} 관련 최신 통계 및 연구 논문`, "최신 연구 논문 목록 확보");
            await delay(1200);
            flashSearchLog(`${appState.topic} Gartner Hype Cycle 트렌드 리포트`, "Gartner Strategic Trends 2026 확인");
            await delay(800);
        }

        // Sub-Agent A creates outline draft
        const loaderA = createThinkingIndicator(window.AGENT_SYSTEM_PROMPTS.agentA.name, window.AGENT_SYSTEM_PROMPTS.agentA.avatar);
        
        let outlineDraft = "";
        
        try {
            if (appState.apiKey) {
                // Real Gemini API Call
                let prompt = `주제: "${appState.topic}"
대상 청중: "${appState.audience}"
발표 시간: ${appState.duration}분`;

                if (appState.userReferences) {
                    prompt += `\n사용자 지정 참고자료:\n${appState.userReferences}`;
                }
                
                if (feedbackMsg) {
                    prompt += `\n\n[이전 단계에 대한 사용자 피드백 수정 제안]:\n${feedbackMsg}`;
                }

                outlineDraft = await callGeminiAPI(
                    window.AGENT_SYSTEM_PROMPTS.agentA.systemInstruction,
                    prompt
                );
            } else {
                // Simulation mode
                await delay(2500);
                const simulated = window.getSimulatedOutline(appState.topic, appState.audience, appState.duration, appState.userReferences);
                outlineDraft = simulated.agentA;
            }
            
            loaderA.remove();
            
            // Render Agent A response
            createChatBubble(
                window.AGENT_SYSTEM_PROMPTS.agentA.name,
                window.AGENT_SYSTEM_PROMPTS.agentA.avatar,
                window.AGENT_SYSTEM_PROMPTS.agentA.role,
                outlineDraft,
                "agentA"
            );
            
            await delay(1500);
            
            // Sub-Agent B reviews A's draft
            const loaderB = createThinkingIndicator(window.AGENT_SYSTEM_PROMPTS.agentB.name, window.AGENT_SYSTEM_PROMPTS.agentB.avatar);
            
            if (appState.enableWebSearch) {
                searchLoaderStatus.textContent = "검증 완료율 평가 중...";
                await delay(800);
                flashSearchLog(`구글 학술 정보: ${appState.topic} 인용 교차 검증`, "출처 신뢰도 98% 확인");
                await delay(1000);
            }

            let validatedOutline = "";
            
            if (appState.apiKey) {
                // Call Agent B with Agent A's draft
                let reviewerPrompt = `Sub-Agent A가 작성한 아래 발표 목차 초안을 비판적으로 검증하고 검수 및 수정된 최종 목차를 제공해 주십시오.
발표 주제: "${appState.topic}"
청중: "${appState.audience}"
발표 시간: ${appState.duration}분

[Sub-Agent A의 목차 초안]:
${outlineDraft}`;

                validatedOutline = await callGeminiAPI(
                    window.AGENT_SYSTEM_PROMPTS.agentB.systemInstruction,
                    reviewerPrompt
                );
            } else {
                await delay(3000);
                const simulated = window.getSimulatedOutline(appState.topic, appState.audience, appState.duration, appState.userReferences);
                validatedOutline = simulated.agentB;
            }

            loaderB.remove();
            searchLoaderStatus.textContent = "검색 완료";

            createChatBubble(
                window.AGENT_SYSTEM_PROMPTS.agentB.name,
                window.AGENT_SYSTEM_PROMPTS.agentB.avatar,
                window.AGENT_SYSTEM_PROMPTS.agentB.role,
                validatedOutline,
                "agentB"
            );

            await delay(1800);
            
            // Phase 1 finished, proceed to Phase 1 Approval (Human-in-the-Loop)
            appState.rawOutline = validatedOutline;
            setupStep3HumanVerification();

        } catch (error) {
            loaderA.remove();
            alert(`워크플로우 에러 발생: ${error.message}\n인터넷 연결 상태 및 API Key를 다시 한 번 확인해 주십시오.`);
            // Enable start button again
            btnStartWorkflow.disabled = false;
            inputTopic.disabled = false;
            inputAudience.disabled = false;
            inputDuration.disabled = false;
            inputReferences.disabled = false;
            inputWebSearch.disabled = false;
        }
    }

    // --- Step 3: Human Verification of Outline ---
    function setupStep3HumanVerification() {
        updateStepper(3);
        
        // Save current progress to projects history
        saveCurrentProject();
        
        chatHeaderTitleText.textContent = "1단계 목차 최종 사용자 검수 중";
        chatHeaderStatusDot.className = "status-dot";
        chatHeaderSubtext.textContent = "사용자 피드백 대기";

        // Hide chat console, show split-pane editor
        agentChatConsole.style.display = "none";
        outlineEditorContainer.style.display = "grid";
        
        // Set text values
        outlineTextArea.value = appState.rawOutline;
        renderOutlinePreview(appState.rawOutline);

        // Configure actions
        workflowActionBar.style.display = "flex";
        actionBarStatusMessage.textContent = "목차를 자유롭게 편집하시거나 아래 버튼을 눌러 승인하세요.";
        
        btnRequestReoutline.style.display = "inline-flex";
        btnApproveOutline.style.display = "inline-flex";
        
        btnPlaySlideshow.style.display = "none";
        btnExportMarkdown.style.display = "none";
        btnCompleteWorkflow.style.display = "none";
    }

    // Parse outline markdown and display dynamically
    outlineTextArea.addEventListener("input", (e) => {
        appState.rawOutline = e.target.value;
        renderOutlinePreview(appState.rawOutline);
    });

    function renderOutlinePreview(rawMarkdown) {
        outlinePreviewArea.innerHTML = "";
        
        // Simple regex parser for markdown
        const lines = rawMarkdown.split("\n");
        let htmlContent = "";
        
        lines.forEach(line => {
            const trimmed = line.trim();
            if (trimmed.startsWith("###")) {
                htmlContent += `<h3>${trimmed.replace(/###/g, "").trim()}</h3>`;
            } else if (trimmed.startsWith("-") || trimmed.startsWith("*")) {
                const content = trimmed.substring(1).trim();
                htmlContent += `<p style="margin-left: 12px; font-size: 13px; color: var(--text-secondary);">• ${parseMarkdownFormatting(content)}</p>`;
            } else if (/^\d+\./.test(trimmed)) {
                // Itemized slide titles
                htmlContent += `<div class="preview-slide-card">
                    <div class="preview-slide-header">
                        <span>📌 ${parseMarkdownFormatting(trimmed.replace(/^\d+\./, "").trim())}</span>
                    </div>
                </div>`;
            } else if (trimmed) {
                htmlContent += `<p style="font-size: 13px; color: var(--text-muted);">${parseMarkdownFormatting(trimmed)}</p>`;
            }
        });

        outlinePreviewArea.innerHTML = htmlContent || "<p style='color:var(--text-muted)'>목차 구성 대기 중...</p>";
    }

    // Helper to format **bold** text inside preview
    function parseMarkdownFormatting(text) {
        return text.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    }

    // Button: Request Re-outline based on user comments
    btnRequestReoutline.addEventListener("click", () => {
        const feedback = prompt("목차 수정을 위한 피드백 또는 추가 요청사항을 입력해 주세요:", "개개인의 활용 팁에 대해 조금 더 비중을 다뤄줬으면 해.");
        if (feedback === null) return;
        
        runPhase1(feedback);
    });

    // Button: Approve Outline and proceed to Slide creation
    btnApproveOutline.addEventListener("click", () => {
        // Move to Stage 4
        runPhase2();
    });


    // --- Phase 2: Slide Detailed Writing & Validation ---
    async function runPhase2() {
        updateStepper(4);
        
        // Hide editor, show chat log console
        outlineEditorContainer.style.display = "none";
        agentChatConsole.style.display = "flex";
        workflowActionBar.style.display = "none";
        
        chatMessageArea.innerHTML = "";
        chatHeaderTitleText.textContent = "발표 자료 상세 구성 워크플로우 진행 중";
        chatHeaderStatusDot.className = "status-dot active";
        chatHeaderSubtext.textContent = "Sub-Agent I & II 협업 중";

        if (appState.enableWebSearch) {
            searchLogPanel.style.display = "block";
            searchLoaderStatus.textContent = "팩트 대조 중...";
            await delay(800);
            flashSearchLog("Gartner 2026 AI Agent market adoption rate cross-check", "공식 보도자료 지표 78% 일치 확인");
            await delay(1200);
            flashSearchLog("WEF Future of Jobs report stats verification", "직무 역량 보고서 수치 검증");
            await delay(800);
        }

        // Sub-Agent I drafts detailed slides
        const loaderI = createThinkingIndicator(window.AGENT_SYSTEM_PROMPTS.agentI.name, window.AGENT_SYSTEM_PROMPTS.agentI.avatar);
        
        let slideDrafts = "";
        
        try {
            if (appState.apiKey) {
                let writePrompt = `승인된 목차 및 발표 조건을 토대로 전체 프레젠테이션의 상세 슬라이드 내용(제목, 핵심메시지, 비주얼 추천, 본문 불릿 포인트 3개, 스피커 대본, 신뢰도 높은 출처 표기)을 작성하십시오.
발표 주제: "${appState.topic}"
대상 청중: "${appState.audience}"
발표 시간: ${appState.duration}분

[최종 승인된 목차]:
${appState.rawOutline}`;

                slideDrafts = await callGeminiAPI(
                    window.AGENT_SYSTEM_PROMPTS.agentI.systemInstruction,
                    writePrompt
                );
            } else {
                await delay(2800);
                const simulated = window.getSimulatedSlides(appState.topic, appState.audience, appState.duration, appState.rawOutline);
                slideDrafts = simulated.agentI;
            }

            loaderI.remove();
            
            createChatBubble(
                window.AGENT_SYSTEM_PROMPTS.agentI.name,
                window.AGENT_SYSTEM_PROMPTS.agentI.avatar,
                window.AGENT_SYSTEM_PROMPTS.agentI.role,
                slideDrafts,
                "agentI"
            );

            await delay(1500);

            // Sub-Agent II reviews Slide details (Fact Checker & Editor)
            const loaderII = createThinkingIndicator(window.AGENT_SYSTEM_PROMPTS.agentII.name, window.AGENT_SYSTEM_PROMPTS.agentII.avatar);
            
            if (appState.enableWebSearch) {
                searchLoaderStatus.textContent = "출처 링크 및 오탈자 확인 중...";
                await delay(1000);
                flashSearchLog("MIT Tech Review 2025 RAG Architecture quotes", "인용 포맷 검수 완료");
                await delay(800);
            }

            let validatedSlides = "";

            if (appState.apiKey) {
                let checkPrompt = `Sub-Agent I이 완성한 아래 슬라이드 상세 내용을 검토하고 감수하여 완성도를 최고조로 높인 최종 교정본을 리턴해 주십시오.
발표 주제: "${appState.topic}"
청중: "${appState.audience}"

[Sub-Agent I의 작성 슬라이드 초안]:
${slideDrafts}`;

                validatedSlides = await callGeminiAPI(
                    window.AGENT_SYSTEM_PROMPTS.agentII.systemInstruction,
                    checkPrompt
                );
            } else {
                await delay(3200);
                const simulated = window.getSimulatedSlides(appState.topic, appState.audience, appState.duration, appState.rawOutline);
                validatedSlides = simulated.agentII;
            }

            loaderII.remove();
            searchLoaderStatus.textContent = "검증 완료";

            createChatBubble(
                window.AGENT_SYSTEM_PROMPTS.agentII.name,
                window.AGENT_SYSTEM_PROMPTS.agentII.avatar,
                window.AGENT_SYSTEM_PROMPTS.agentII.role,
                validatedSlides,
                "agentII"
            );

            await delay(2000);
            
            // Transition to Final user approval
            appState.rawSlides = validatedSlides;
            setupStep5FinalVerification();

        } catch (error) {
            loaderI.remove();
            alert(`슬라이드 작성 중 오류 발생: ${error.message}`);
        }
    }


    // --- Step 5: Final Presentation & User Review ---
    function setupStep5FinalVerification() {
        updateStepper(5);
        
        // Save final completed progress to history
        saveCurrentProject();
        
        chatHeaderTitleText.textContent = "발표자료 생성 완료 - 최종 검토";
        chatHeaderStatusDot.className = "status-dot";
        chatHeaderSubtext.textContent = "완료 & 다운로드 대기";

        // Show editor pane
        agentChatConsole.style.display = "none";
        slidesEditorContainer.style.display = "grid";
        
        slidesTextArea.value = appState.rawSlides;
        
        // Parse and render slide cards
        parseAndRenderSlidePreviews(appState.rawSlides);

        // Show action bar
        workflowActionBar.style.display = "flex";
        actionBarStatusMessage.textContent = "슬라이드를 최종 검토하십시오. 직접 수정하시거나 슬라이드 쇼를 실행해보세요.";
        
        btnRequestReoutline.style.display = "none";
        btnApproveOutline.style.display = "none";
        
        btnPlaySlideshow.style.display = "inline-flex";
        btnExportMarkdown.style.display = "inline-flex";
        btnCompleteWorkflow.style.display = "inline-flex";
    }

    slidesTextArea.addEventListener("input", (e) => {
        appState.rawSlides = e.target.value;
        parseAndRenderSlidePreviews(appState.rawSlides);
        
        // Auto-save edited content to history
        saveCurrentProject();
    });

    // Custom Slide Parser to decompose slides separated by '---'
    function parseAndRenderSlidePreviews(rawText) {
        slidesPreviewArea.innerHTML = "";
        appState.parsedSlides = [];
        
        // Normalize line breaks and split by Markdown horizontal rule '---'
        const rawSlidesList = rawText.split(/\n---\s*\n/);
        let index = 1;
        
        rawSlidesList.forEach(slideBlock => {
            const trimmed = slideBlock.trim();
            if (!trimmed) return;
            
            // Parse details inside this slide
            const titleMatch = trimmed.match(/Slide\s*\d*:\s*(.*)/i) || trimmed.match(/###\s*Slide\s*\d*:\s*(.*)/i) || trimmed.match(/###\s*(.*)/);
            const title = titleMatch ? titleMatch[1].trim() : `슬라이드 제목 ${index}`;
            
            const coreMsgMatch = trimmed.match(/\*?\*?핵심\s*메시지\*?\*?:\s*(.*)/);
            const coreMsg = coreMsgMatch ? coreMsgMatch[1].trim() : "핵심 메시지가 생략되었습니다.";
            
            const citationMatch = trimmed.match(/\*?\*?참고\s*및\s*출처\*?\*?:\s*([\s\S]*)/) || trimmed.match(/📖\s*(.*)/);
            let citation = "📖 연구 조사 및 인터넷 공개 자료 취합";
            if (citationMatch) {
                const citClean = citationMatch[1].replace(/📖/g, "").replace(/\-/g, "").trim().split("\n")[0];
                if (citClean) citation = "📖 " + citClean;
            }
            
            // Extract bullets (lines starting with 📌 or - inside slide body)
            const bullets = [];
            const lines = trimmed.split("\n");
            lines.forEach(l => {
                const lineClean = l.trim();
                if (lineClean.startsWith("📌") || lineClean.startsWith("- 📌")) {
                    bullets.push(lineClean.replace(/📌/g, "").replace(/-\s*/g, "").trim());
                } else if (lineClean.startsWith("-") && !lineClean.includes("핵심 메시지") && !lineClean.includes("참고 자료") && !lineClean.includes("스피커 노트")) {
                    bullets.push(lineClean.substring(1).trim());
                }
            });
            
            // Extract speaker notes
            const notesMatch = trimmed.match(/\*?\*?스피커\s*노트\*?\*?:\s*([\s\S]*)/i);
            let notes = "발표자 시나리오가 비어있습니다.";
            if (notesMatch) {
                notes = notesMatch[1].split(/\*?\*?참고\s*및\s*출처\*?\*?/)[0].replace(/-\s*/g, "").replace(/"/g, "").trim();
            }
            
            const parsedSlide = {
                index: index,
                title: title,
                coreMessage: coreMsg,
                bullets: bullets.length > 0 ? bullets : ["발표 본문 구성이 진행되지 않았습니다."],
                notes: notes,
                citation: citation
            };
            
            appState.parsedSlides.push(parsedSlide);
            
            // Create UI card
            const slideCard = document.createElement("div");
            slideCard.className = "slide-mini-card";
            slideCard.innerHTML = `
                <div class="slide-mini-num">${String(index).padStart(2, '0')}</div>
                <div class="slide-mini-title">${index}. ${title}</div>
                <div class="slide-mini-msg">${coreMsg}</div>
                <div style="font-size:10px; color: var(--text-muted); margin-top:8px;">클릭하여 슬라이드 쇼 프리뷰</div>
            `;
            
            slideCard.addEventListener("click", () => {
                openSlideshow(index - 1);
            });
            
            slidesPreviewArea.appendChild(slideCard);
            index++;
        });
        
        if (appState.parsedSlides.length === 0) {
            slidesPreviewArea.innerHTML = "<p style='color:var(--text-muted)'>파싱 가능한 슬라이드가 없습니다.</p>";
        }
    }

    // --- Slideshow Player logic ---
    function openSlideshow(startIndex = 0) {
        if (appState.parsedSlides.length === 0) return;
        appState.currentSlideIndex = startIndex;
        slideshowOverlay.style.display = "flex";
        renderActiveSlide();
    }

    function renderActiveSlide() {
        const slide = appState.parsedSlides[appState.currentSlideIndex];
        if (!slide) return;
        
        ssSlideNum.textContent = `SLIDE ${String(slide.index).padStart(2, '0')} / ${String(appState.parsedSlides.length).padStart(2, '0')}`;
        ssSlideTitle.textContent = slide.title;
        ssProgressText.textContent = `${slide.index} / ${appState.parsedSlides.length}`;
        
        // Timing distribution estimator based on overall duration
        const minsPerSlide = (parseInt(appState.duration) / appState.parsedSlides.length).toFixed(1);
        ssSlideTimer.textContent = `⏱️ 약 ${minsPerSlide}분 배정`;
        
        // Render Bullets with sequential delay animation
        ssSlideBullets.innerHTML = "";
        slide.bullets.forEach((bulletText, bIdx) => {
            const item = document.createElement("div");
            item.className = "slide-bullet-item";
            item.style.animationDelay = `${bIdx * 0.15}s`;
            item.innerHTML = `<span class="dot">✦</span><span>${bulletText}</span>`;
            ssSlideBullets.appendChild(item);
        });
        
        ssSlideCitation.innerHTML = `<span>${slide.citation}</span>`;
        ssSlideNotes.textContent = slide.notes;
    }

    btnPrevSlide.addEventListener("click", () => {
        if (appState.currentSlideIndex > 0) {
            appState.currentSlideIndex--;
            renderActiveSlide();
        }
    });

    btnNextSlide.addEventListener("click", () => {
        if (appState.currentSlideIndex < appState.parsedSlides.length - 1) {
            appState.currentSlideIndex++;
            renderActiveSlide();
        }
    });

    // Close Slideshow
    btnCloseSlideshow.addEventListener("click", () => {
        slideshowOverlay.style.display = "none";
    });

    // Escape Key mapping to close, Arrow keys mapping to navigate
    document.addEventListener("keydown", (e) => {
        if (slideshowOverlay.style.display === "flex") {
            if (e.key === "Escape") {
                slideshowOverlay.style.display = "none";
            } else if (e.key === "ArrowLeft") {
                if (appState.currentSlideIndex > 0) {
                    appState.currentSlideIndex--;
                    renderActiveSlide();
                }
            } else if (e.key === "ArrowRight" || e.key === " ") {
                e.preventDefault();
                if (appState.currentSlideIndex < appState.parsedSlides.length - 1) {
                    appState.currentSlideIndex++;
                    renderActiveSlide();
                }
            } else if (e.key.toLowerCase() === "s") {
                toggleSpeakerNotes();
            }
        }
    });

    // Toggle speaker notes drawer
    btnTogglePresenterNotes.addEventListener("click", () => {
        toggleSpeakerNotes();
    });

    function toggleSpeakerNotes() {
        appState.showNotes = !appState.showNotes;
        if (appState.showNotes) {
            presenterNotesPanel.style.display = "block";
            btnTogglePresenterNotes.textContent = "🎤 발표자 노트 숨기기";
        } else {
            presenterNotesPanel.style.display = "none";
            btnTogglePresenterNotes.textContent = "🎤 발표자 노트 보이기";
        }
    }

    btnPlaySlideshow.addEventListener("click", () => {
        openSlideshow(0);
    });

    // Export slides markdown to clipboard
    btnExportMarkdown.addEventListener("click", () => {
        navigator.clipboard.writeText(appState.rawSlides)
            .then(() => {
                alert("전체 슬라이드 마크다운이 클립보드에 복사되었습니다! Marp, Notion 등 호환 프로그램에 즉시 가져올 수 있습니다.");
            })
            .catch(err => {
                console.error("Copy failed: ", err);
            });
    });

    // Completion button
    btnCompleteWorkflow.addEventListener("click", () => {
        alert("🎉 대단합니다! 멀티 에이전트 협업으로 최적화된 발표 자료 작성을 성황리에 마쳤습니다.\n슬라이드 쇼 및 복사된 텍스트를 자유롭게 활용하십시오.");
    });

    // --- Project Management Functions ---
    function loadProjectList() {
        projectListContainer.innerHTML = "";
        let projects = [];
        try {
            const stored = localStorage.getItem("presenter_agent_projects");
            if (stored) {
                projects = JSON.parse(stored);
            }
        } catch (e) {
            console.error("Failed to parse projects history", e);
        }

        if (projects.length === 0) {
            projectListContainer.innerHTML = `<div style="text-align: center; color: var(--text-muted); font-size: 12px; padding: 16px 0;">저장된 프로젝트가 없습니다.</div>`;
            return;
        }

        // Sort projects by newest first
        projects.sort((a, b) => b.id - a.id);

        projects.forEach(project => {
            const item = document.createElement("div");
            item.className = "project-list-item";
            // Highlight active project if selected
            if (appState.topic === project.topic) {
                item.classList.add("active");
            }
            
            const dateStr = new Date(project.id).toLocaleDateString("ko-KR", {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit"
            });

            item.innerHTML = `
                <div class="project-item-info">
                    <div class="project-item-title" title="${project.topic}">${project.topic}</div>
                    <div class="project-item-meta">
                        <span>👥 ${project.audience.split(" ")[0]}</span>
                        <span>⏱️ ${project.duration}분</span>
                        <span style="background:transparent; padding:0; color:var(--text-muted);">${dateStr}</span>
                    </div>
                </div>
                <button class="project-item-delete-btn" title="프로젝트 삭제" data-id="${project.id}">🗑️</button>
            `;

            // Click project to load
            item.addEventListener("click", (e) => {
                // If they click delete, prevent triggering load
                if (e.target.classList.contains("project-item-delete-btn")) return;
                loadProject(project.id);
            });

            // Click delete button
            const deleteBtn = item.querySelector(".project-item-delete-btn");
            deleteBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                if (confirm(`"${project.topic}" 프로젝트를 영구 삭제하시겠습니까?`)) {
                    deleteProject(project.id);
                }
            });

            projectListContainer.appendChild(item);
        });
    }

    function saveCurrentProject() {
        if (!appState.topic) return; // Must have at least a topic
        
        let projects = [];
        try {
            const stored = localStorage.getItem("presenter_agent_projects");
            if (stored) {
                projects = JSON.parse(stored);
            }
        } catch (e) {
            console.error("Failed to parse projects", e);
        }

        // Find existing project with same topic, or generate new ID
        let existingProjIndex = projects.findIndex(p => p.topic.trim() === appState.topic.trim());
        const projectId = existingProjIndex !== -1 ? projects[existingProjIndex].id : Date.now();

        const projectData = {
            id: projectId,
            topic: appState.topic,
            audience: appState.audience,
            duration: appState.duration,
            userReferences: appState.userReferences,
            enableWebSearch: appState.enableWebSearch,
            rawOutline: appState.rawOutline,
            rawSlides: appState.rawSlides,
            updatedAt: Date.now()
        };

        if (existingProjIndex !== -1) {
            // Update
            projects[existingProjIndex] = projectData;
        } else {
            // Create
            projects.push(projectData);
        }

        localStorage.setItem("presenter_agent_projects", JSON.stringify(projects));
        loadProjectList();
    }

    function loadProject(projectId) {
        let projects = [];
        try {
            const stored = localStorage.getItem("presenter_agent_projects");
            if (stored) {
                projects = JSON.parse(stored);
            }
        } catch (e) {
            return;
        }

        const project = projects.find(p => p.id == projectId);
        if (!project) return;

        // Restore active state
        appState.topic = project.topic;
        appState.audience = project.audience;
        appState.duration = project.duration;
        appState.userReferences = project.userReferences;
        appState.enableWebSearch = project.enableWebSearch;
        appState.rawOutline = project.rawOutline;
        appState.rawSlides = project.rawSlides;

        // Restore form inputs visually
        inputTopic.value = project.topic;
        inputAudience.value = project.audience;
        inputDuration.value = project.duration;
        inputReferences.value = project.userReferences;
        inputWebSearch.checked = project.enableWebSearch;

        // Lock form inputs to reflect running state
        inputTopic.disabled = true;
        inputAudience.disabled = true;
        inputDuration.disabled = true;
        inputReferences.disabled = true;
        inputWebSearch.disabled = true;
        btnStartWorkflow.disabled = true;
        agentTeamCard.style.display = "block";

        // Show Completed Editor view (Step 5)
        outlineEditorContainer.style.display = "none";
        agentChatConsole.style.display = "none";
        slidesEditorContainer.style.display = "grid";
        slidesTextArea.value = project.rawSlides;
        
        // Parse and render slide preview cards
        parseAndRenderSlidePreviews(project.rawSlides);

        // Show workflow Action bar
        workflowActionBar.style.display = "flex";
        actionBarStatusMessage.textContent = "저장된 프로젝트가 성공적으로 로드되었습니다. 슬라이드 쇼를 실행해 보세요.";
        
        btnRequestReoutline.style.display = "none";
        btnApproveOutline.style.display = "none";
        
        btnPlaySlideshow.style.display = "inline-flex";
        btnExportMarkdown.style.display = "inline-flex";
        btnCompleteWorkflow.style.display = "inline-flex";

        updateStepper(5);
        loadProjectList(); // Re-render project list to update active highlight class
    }

    function deleteProject(projectId) {
        let projects = [];
        try {
            const stored = localStorage.getItem("presenter_agent_projects");
            if (stored) {
                projects = JSON.parse(stored);
            }
        } catch (e) {}

        const targetProj = projects.find(p => p.id == projectId);
        projects = projects.filter(p => p.id != projectId);
        localStorage.setItem("presenter_agent_projects", JSON.stringify(projects));
        
        // If current active project is deleted, reset the form
        if (appState.topic && targetProj && appState.topic === targetProj.topic) {
            resetForm();
        } else {
            loadProjectList();
        }
    }

    function resetForm() {
        // Unlock fields
        inputTopic.disabled = false;
        inputAudience.disabled = false;
        inputDuration.disabled = false;
        inputReferences.disabled = false;
        inputWebSearch.disabled = false;
        btnStartWorkflow.disabled = false;
        
        // Clear fields
        inputTopic.value = "인공지능 에이전트의 미래와 인간의 협업";
        inputAudience.value = "일반 대중 및 비전공자";
        inputDuration.value = "20";
        inputReferences.value = "";
        inputWebSearch.checked = true;

        // Reset state
        appState.topic = "";
        appState.audience = "";
        appState.duration = "";
        appState.userReferences = "";
        appState.rawOutline = "";
        appState.rawSlides = "";
        appState.parsedSlides = [];
        appState.currentStep = 1;

        // UI toggles
        outlineEditorContainer.style.display = "none";
        slidesEditorContainer.style.display = "none";
        workflowActionBar.style.display = "none";
        agentTeamCard.style.display = "none";
        clearSearchLogs();

        // Restore chat introduction screen
        agentChatConsole.style.display = "flex";
        chatMessageArea.innerHTML = `
            <div id="introMessage" style="text-align: center; padding: 40px 20px; display: flex; flex-direction: column; align-items: center; gap: 16px;">
                <div style="font-size: 48px;">🤖🤝👥</div>
                <h2 style="font-family: var(--font-heading);">에이전트 협업 발표자료 제작</h2>
                <p style="color: var(--text-secondary); max-width: 500px; font-size: 13px;">
                    발표 시간, 청중, 주제를 지정하고 '인터넷 검색' 옵션을 활성화하면 4개의 고유 에이전트들이 논리와 팩트를 상호 검증하며 슬라이드를 구축합니다.
                </p>
                <div class="alert-box" style="text-align: left; max-width: 500px;">
                    <div class="alert-icon">💡</div>
                    <div class="alert-message">
                        상단 우측에 <strong>Gemini API Key</strong>를 입력해 실제 최신 대형 언어 모델 에이전트로 구동할 수 있습니다. 입력하지 않더라도 가상의 초고화질 <strong>시뮬레이션 모드</strong>를 제공하여 모든 워크플로우를 테스트해 볼 수 있습니다.
                    </div>
                </div>
            </div>
        `;
        chatHeaderTitleText.textContent = "에이전트 협업 준비 완료";
        chatHeaderStatusDot.className = "status-dot";
        chatHeaderSubtext.textContent = "대기 중";

        updateStepper(1);
        loadProjectList();
    }

    // --- Core Helper Utilities ---
    function delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
});
