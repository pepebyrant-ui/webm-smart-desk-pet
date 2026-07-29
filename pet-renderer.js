const zhc_States = {
  WANDER: 'wander',
  SLEEP: 'sleep',
  SIT: 'sit',
  POKE: 'poke',
  SPECIAL: 'special'
};

class zhc_DesktopPet {
  constructor(zhc_canvas) {
    this.zhc_canvas = zhc_canvas;
    this.zhc_ctx = zhc_canvas.getContext('2d');
    this.zhc_currentState = zhc_States.WANDER;
    this.zhc_wanderSubState = 'still';
    this.zhc_prevState = zhc_States.WANDER;
    this.zhc_videos = {};
    this.zhc_audio = null;
    this.zhc_animPlaying = false;
    this.zhc_dragStartX = undefined;
    this.zhc_dragStartY = undefined;
    this.zhc_dragMoved = false;
    this.zhc_lastDrawnVideo = null;
    this.zhc_lastFrameCanvas = document.createElement('canvas');
    this.zhc_wanderReady = false;
    this.zhc_gameStarted = false;
    this.zhc_gameLoopBound = this.zhc_gameLoop.bind(this);

    // 百度 ASR 配置
    this.zhc_baiduAppId = '';
    this.zhc_baiduApiKey = '';
    this.zhc_baiduSecretKey = '';
    // DeepSeek 配置
    this.zhc_deepSeekKey = '';

    // 录音相关
    this.zhc_recording = false;
    this.zhc_mediaRecorder = null;
    this.zhc_audioChunks = [];

    this.zhc_canvas.width = 300;
    this.zhc_canvas.height = 300;
    this.zhc_lastFrameCanvas.width = 300;
    this.zhc_lastFrameCanvas.height = 300;
  }

  // 设置百度参数
  zhc_setBaiduConfig(appId, apiKey, secretKey) {
    this.zhc_baiduAppId = appId;
    this.zhc_baiduApiKey = apiKey;
    this.zhc_baiduSecretKey = secretKey;
  }

  zhc_setDeepSeekKey(key) {
    this.zhc_deepSeekKey = key;
  }

  zhc_setVideo(zhc_state, zhc_video, zhc_loop) {
    this.zhc_videos[zhc_state] = { video: zhc_video, loop: zhc_loop };
    if (zhc_state === 'still' || zhc_state === 'walk') {
      const zhc_checkWanderReady = () => {
        const zhc_stillReady = this.zhc_videos['still']?.video.readyState >= 2;
        const zhc_walkReady = this.zhc_videos['walk']?.video.readyState >= 2;
        if (zhc_stillReady && zhc_walkReady) {
          this.zhc_wanderReady = true;
          this.zhc_tryStartGame();
        }
      };
      zhc_video.addEventListener('loadeddata', zhc_checkWanderReady, { once: true });
    }
  }

  zhc_setAudio(zhc_url) {
    this.zhc_audio = new Audio(zhc_url);
  }

  zhc_tryStartGame() {
    if (this.zhc_gameStarted) return;
    if (this.zhc_wanderReady || (!this.zhc_videos['still'] && !this.zhc_videos['walk'])) {
      this.zhc_wanderReady = true;
      this.zhc_gameStarted = true;
      this.zhc_playCurrentVideo();
      requestAnimationFrame(this.zhc_gameLoopBound);
    }
  }

  zhc_playCurrentVideo() {
    const zhc_vidKey = (this.zhc_currentState === zhc_States.WANDER) ? this.zhc_wanderSubState : this.zhc_currentState;
    const zhc_entry = this.zhc_videos[zhc_vidKey];
    if (!zhc_entry || zhc_entry.video.readyState < 2) return;
    const zhc_vid = zhc_entry.video;
    zhc_vid.currentTime = 0;
    zhc_vid.loop = true;
    zhc_vid.play().catch(e => {});
    this.zhc_lastDrawnVideo = zhc_vid;
  }

  zhc_startDrag() {
    if (this.zhc_currentState === zhc_States.WANDER && this.zhc_wanderSubState !== 'walk') {
      this.zhc_wanderSubState = 'walk';
      this.zhc_playCurrentVideo();
    }
  }

  zhc_endDrag() {
    if (this.zhc_currentState === zhc_States.WANDER && this.zhc_wanderSubState === 'walk') {
      this.zhc_wanderSubState = 'still';
      this.zhc_playCurrentVideo();
    }
  }

  zhc_setState(zhc_newState) {
    if (this.zhc_animPlaying && (this.zhc_currentState === zhc_States.POKE || this.zhc_currentState === zhc_States.SPECIAL))
      return;

    if (zhc_newState === zhc_States.SPECIAL) {
      this.zhc_prevState = this.zhc_currentState;
    }

    const zhc_old = this.zhc_currentState;
    this.zhc_currentState = zhc_newState;

    if (zhc_old === zhc_States.POKE) {
      this.zhc_currentState = zhc_States.WANDER;
      this.zhc_wanderSubState = 'still';
      this.zhc_playCurrentVideo();
      return;
    }

    if (zhc_newState === zhc_States.WANDER) {
      if (zhc_old !== zhc_States.WANDER) {
        this.zhc_wanderSubState = 'still';
        this.zhc_playCurrentVideo();
      }
    }

    const zhc_oldVideoKey = (zhc_old === zhc_States.WANDER) ? this.zhc_wanderSubState : zhc_old;
    const zhc_oldEntry = this.zhc_videos[zhc_oldVideoKey];
    if (zhc_oldEntry?.video.readyState >= 2) {
      this.zhc_lastDrawnVideo = zhc_oldEntry.video;
    }

    if (zhc_newState !== zhc_States.WANDER) {
      const zhc_entry = this.zhc_videos[zhc_newState];
      if (zhc_entry) {
        const zhc_vid = zhc_entry.video;
        zhc_vid.currentTime = 0;
        zhc_vid.loop = zhc_entry.loop;
        zhc_vid.play();
        if (!zhc_entry.loop) {
          this.zhc_animPlaying = true;
          zhc_vid.addEventListener('ended', () => {
            this.zhc_animPlaying = false;
            if (zhc_newState === zhc_States.POKE) {
              this.zhc_setState(zhc_States.WANDER);
            } else if (zhc_newState === zhc_States.SPECIAL) {
              this.zhc_setState(this.zhc_prevState);
            }
          }, { once: true });
        }
        if (zhc_newState === zhc_States.POKE && this.zhc_audio) {
          this.zhc_audio.currentTime = 0;
          this.zhc_audio.play().catch(() => {});
        }
      }
    }
  }

  zhc_draw() {
    this.zhc_ctx.clearRect(0, 0, 300, 300);
    const zhc_videoKey = (this.zhc_currentState === zhc_States.WANDER) ? this.zhc_wanderSubState : this.zhc_currentState;
    const zhc_entry = this.zhc_videos[zhc_videoKey];

    let zhc_source = null;
    if (zhc_entry?.video.readyState >= 2) {
      zhc_source = zhc_entry.video;
    } else if (this.zhc_lastDrawnVideo?.readyState >= 2) {
      zhc_source = this.zhc_lastDrawnVideo;
    } else if (this.zhc_lastFrameCanvas.width > 0) {
      this.zhc_ctx.drawImage(this.zhc_lastFrameCanvas, 0, 0);
      return;
    }

    if (zhc_source) {
      const vw = zhc_source.videoWidth || zhc_source.width;
      const vh = zhc_source.videoHeight || zhc_source.height;
      if (vw && vh && vw > 0 && vh > 0) {
        const scale = Math.min(300 / vw, 300 / vh);
        const dw = vw * scale;
        const dh = vh * scale;
        const dx = (300 - dw) / 2;
        const dy = (300 - dh) / 2;
        this.zhc_ctx.drawImage(zhc_source, dx, dy, dw, dh);
      } else {
        this.zhc_ctx.drawImage(zhc_source, 0, 0, 300, 300);
      }
    }
    this.zhc_lastDrawnVideo = zhc_source;

    // 录音指示器
    if (this.zhc_recording) {
      this.zhc_ctx.fillStyle = 'rgba(255,0,0,0.7)';
      this.zhc_ctx.beginPath();
      this.zhc_ctx.arc(150, 30, 10, 0, Math.PI * 2);
      this.zhc_ctx.fill();
    }

    this.zhc_saveLastFrame();
  }

  zhc_saveLastFrame() {
    const zhc_fc = this.zhc_lastFrameCanvas;
    const zhc_fctx = zhc_fc.getContext('2d');
    zhc_fc.width = 300;
    zhc_fc.height = 300;
    zhc_fctx.drawImage(this.zhc_canvas, 0, 0);
  }

  zhc_gameLoop() {
    this.zhc_draw();
    requestAnimationFrame(this.zhc_gameLoopBound);
  }

  // --- 戳一戳触发录音 ---
  async zhc_handleClick() {
    if (this.zhc_currentState === zhc_States.POKE || this.zhc_currentState === zhc_States.SPECIAL) return;

    if (!this.zhc_baiduAppId || !this.zhc_baiduApiKey || !this.zhc_baiduSecretKey) {
      alert('请先在设置中填入百度语音识别 AppID、API Key、Secret Key');
      return;
    }
    if (!this.zhc_deepSeekKey) {
      alert('请先在设置中填入 DeepSeek API Key');
      return;
    }

    if (this.zhc_recording) {
      this.zhc_stopRecording();
    } else {
      // 开始录音：播放戳一戳动画和语音
      this.zhc_setState(zhc_States.POKE);
      this.zhc_startRecording();
    }
  }

  async zhc_startRecording() {
    try {
      const zhc_stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.zhc_mediaRecorder = new MediaRecorder(zhc_stream);
      this.zhc_audioChunks = [];
      this.zhc_recording = true;

      this.zhc_mediaRecorder.ondataavailable = (e) => {
        this.zhc_audioChunks.push(e.data);
      };

      this.zhc_mediaRecorder.onstop = async () => {
        this.zhc_recording = false;
        const zhc_blob = new Blob(this.zhc_audioChunks, { type: 'audio/webm' });
        this.zhc_mediaRecorder.stream.getTracks().forEach(t => t.stop());
        this.zhc_mediaRecorder = null;
        await this.zhc_processAudio(zhc_blob);
      };

      this.zhc_mediaRecorder.start();
    } catch (e) {
      alert('无法访问麦克风');
      this.zhc_recording = false;
    }
  }

  zhc_stopRecording() {
    if (this.zhc_mediaRecorder && this.zhc_recording) {
      this.zhc_mediaRecorder.stop();
    }
  }

  // 百度语音识别：获取 access_token -> 发送音频
  async zhc_baiduAsr(audioBlob) {
    // 1. 获取 token
    const tokenUrl = `https://openapi.baidu.com/oauth/2.0/token?grant_type=client_credentials&client_id=${this.zhc_baiduApiKey}&client_secret=${this.zhc_baiduSecretKey}`;
    let token = '';
    try {
      const resp = await fetch(tokenUrl);
      const data = await resp.json();
      token = data.access_token;
    } catch (e) {
      alert('获取百度 token 失败');
      return '';
    }

    // 2. 语音识别
    const formData = new FormData();
    formData.append('format', 'webm');
    formData.append('rate', 16000);
    formData.append('channel', 1);
    formData.append('cuid', this.zhc_baiduAppId);
    formData.append('token', token);
    formData.append('speech', audioBlob, 'audio.webm');
    formData.append('len', audioBlob.size);
    formData.append('dev_pid', 1537); // 普通话

    try {
      const asrResp = await fetch('https://vop.baidu.com/server_api', {
        method: 'POST',
        body: formData
      });
      const asrData = await asrResp.json();
      if (asrData.err_no === 0) {
        return asrData.result[0] || '';
      } else {
        alert('语音识别失败: ' + asrData.err_msg);
        return '';
      }
    } catch (e) {
      alert('语音识别网络错误');
      return '';
    }
  }

  // 处理音频：百度转文字 -> DeepSeek 对话 -> TTS + 特殊动画
  async zhc_processAudio(blob) {
    const zhc_transcript = await this.zhc_baiduAsr(blob);
    if (!zhc_transcript) return;

    // DeepSeek 对话
    let zhc_reply = '';
    try {
      const resp = await fetch('https://api.deepseek.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.zhc_deepSeekKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'deepseek-v4-pro',
          messages: [{ role: 'user', content: zhc_transcript }],
          max_tokens: 100
        })
      });
      if (!resp.ok) throw new Error('DeepSeek 请求失败');
      const json = await resp.json();
      zhc_reply = json.choices[0].message.content;
    } catch (e) {
      alert('DeepSeek 对话失败: ' + e.message);
      return;
    }

    // TTS 朗读
    const utter = new SpeechSynthesisUtterance(zhc_reply);
    utter.lang = 'zh-CN';
    window.speechSynthesis.speak(utter);

    // 播放特殊动作动画
    this.zhc_setState(zhc_States.SPECIAL);
  }

  zhc_handleRightClick(zhc_mode) {
    if (this.zhc_currentState === zhc_States.POKE || this.zhc_currentState === zhc_States.SPECIAL) return;
    const zhc_map = {
      wander: zhc_States.WANDER,
      sleep: zhc_States.SLEEP,
      sit: zhc_States.SIT,
      special: zhc_States.SPECIAL
    };
    if (zhc_map[zhc_mode]) this.zhc_setState(zhc_map[zhc_mode]);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const zhc_canvas = document.getElementById('zhc_petCanvas');
  const zhc_pet = new zhc_DesktopPet(zhc_canvas);
  const zhc_menu = document.getElementById('zhc_contextMenu');
  const zhc_settingsPanel = document.getElementById('zhc_settingsPanel');
  let zhc_loadedConfig = {};

  setTimeout(() => {
    if (!zhc_pet.zhc_gameStarted) {
      zhc_pet.zhc_wanderReady = true;
      zhc_pet.zhc_tryStartGame();
    }
  }, 3000);

  zhc_canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    zhc_menu.style.left = e.clientX + 'px';
    zhc_menu.style.top = e.clientY + 'px';
    zhc_menu.style.display = 'block';
  });

  zhc_menu.addEventListener('click', (e) => {
    const zhc_li = e.target.closest('li');
    if (!zhc_li) return;
    const zhc_mode = zhc_li.dataset.mode;
    if (zhc_mode === 'zhc_settings') zhc_settingsPanel.style.display = 'block';
    else zhc_pet.zhc_handleRightClick(zhc_mode);
    zhc_menu.style.display = 'none';
  });

  document.addEventListener('click', () => { zhc_menu.style.display = 'none'; });

  zhc_canvas.addEventListener('mousedown', (e) => {
    if (e.button === 2) return;
    if (e.button === 0) {
      zhc_pet.zhc_dragStartX = e.screenX;
      zhc_pet.zhc_dragStartY = e.screenY;
      zhc_pet.zhc_dragMoved = false;
    }
  });

  window.addEventListener('mousemove', (e) => {
    if (zhc_pet.zhc_dragStartX !== undefined && e.buttons === 1) {
      const zhc_dx = e.screenX - zhc_pet.zhc_dragStartX;
      const zhc_dy = e.screenY - zhc_pet.zhc_dragStartY;
      if (Math.abs(zhc_dx) > 2 || Math.abs(zhc_dy) > 2) {
        if (!zhc_pet.zhc_dragMoved) zhc_pet.zhc_startDrag();
        zhc_pet.zhc_dragMoved = true;
        if (window.zhc_petAPI && window.zhc_petAPI.zhc_moveWindow) {
          window.zhc_petAPI.zhc_moveWindow(zhc_dx, zhc_dy);
        }
        zhc_pet.zhc_dragStartX = e.screenX;
        zhc_pet.zhc_dragStartY = e.screenY;
      }
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (zhc_pet.zhc_dragStartX === undefined) return;
    if (zhc_pet.zhc_dragMoved) {
      zhc_pet.zhc_endDrag();
    } else if (e.button === 0) {
      zhc_pet.zhc_handleClick();
    }
    zhc_pet.zhc_dragStartX = undefined;
    zhc_pet.zhc_dragStartY = undefined;
    zhc_pet.zhc_dragMoved = false;
  });

  if (window.zhc_petAPI) {
    window.zhc_petAPI.zhc_onOpenSettings(() => { zhc_settingsPanel.style.display = 'block'; });
  }

  document.getElementById('zhc_closeSettings').addEventListener('click', () => {
    zhc_settingsPanel.style.display = 'none';
  });

  document.getElementById('zhc_saveSettings').addEventListener('click', async () => {
    const zhc_updatedConfig = { ...zhc_loadedConfig };

    const zhc_files = ['still', 'walk', 'sleep', 'sit', 'poke', 'special', 'audio'];
    for (let zhc_key of zhc_files) {
      const zhc_fileInput = document.getElementById(zhc_key === 'audio' ? 'zhc_audio' : `zhc_${zhc_key}`);
      const zhc_file = zhc_fileInput ? zhc_fileInput.files[0] : null;
      if (zhc_file) {
        zhc_updatedConfig[zhc_key] = zhc_file.path;
      }
    }

    // 百度 ASR 配置
    const baiduAppId = document.getElementById('zhc_baiduAppId').value;
    const baiduApiKey = document.getElementById('zhc_baiduApiKey').value;
    const baiduSecretKey = document.getElementById('zhc_baiduSecretKey').value;
    if (baiduAppId) zhc_updatedConfig.baiduAppId = baiduAppId;
    if (baiduApiKey) zhc_updatedConfig.baiduApiKey = baiduApiKey;
    if (baiduSecretKey) zhc_updatedConfig.baiduSecretKey = baiduSecretKey;

    // DeepSeek Key
    const deepSeekKey = document.getElementById('zhc_deepSeekKey').value;
    if (deepSeekKey) zhc_updatedConfig.deepSeekKey = deepSeekKey;

    await window.zhc_petAPI.zhc_saveConfig(zhc_updatedConfig);
    // 立即生效
    zhc_pet.zhc_setBaiduConfig(
      zhc_updatedConfig.baiduAppId || '',
      zhc_updatedConfig.baiduApiKey || '',
      zhc_updatedConfig.baiduSecretKey || ''
    );
    zhc_pet.zhc_setDeepSeekKey(zhc_updatedConfig.deepSeekKey || '');

    zhc_loadedConfig = zhc_updatedConfig;
    alert('设置已保存，重启后继续生效');
    zhc_settingsPanel.style.display = 'none';
  });

  window.zhc_petAPI.zhc_onLoadConfig((zhc_config) => {
    if (!zhc_config) return;
    zhc_loadedConfig = { ...zhc_config };
    // 恢复所有配置
    if (zhc_config.baiduAppId || zhc_config.baiduApiKey || zhc_config.baiduSecretKey) {
      zhc_pet.zhc_setBaiduConfig(
        zhc_config.baiduAppId || '',
        zhc_config.baiduApiKey || '',
        zhc_config.baiduSecretKey || ''
      );
      document.getElementById('zhc_baiduAppId').value = zhc_config.baiduAppId || '';
      document.getElementById('zhc_baiduApiKey').value = zhc_config.baiduApiKey || '';
      document.getElementById('zhc_baiduSecretKey').value = zhc_config.baiduSecretKey || '';
    }
    if (zhc_config.deepSeekKey) {
      zhc_pet.zhc_setDeepSeekKey(zhc_config.deepSeekKey);
      document.getElementById('zhc_deepSeekKey').value = zhc_config.deepSeekKey;
    }
    for (let zhc_key in zhc_config) {
      if (zhc_key === 'audio') {
        zhc_pet.zhc_setAudio('file:///' + zhc_config[zhc_key].replace(/\\/g, '/'));
      } else if (['still', 'walk', 'sleep', 'sit', 'poke', 'special'].includes(zhc_key)) {
        const zhc_vid = document.createElement('video');
        zhc_vid.src = 'file:///' + zhc_config[zhc_key].replace(/\\/g, '/');
        zhc_vid.muted = true;
        zhc_vid.preload = 'auto';
        const zhc_loop = (zhc_key !== 'special' && zhc_key !== 'poke');
        zhc_pet.zhc_setVideo(zhc_key, zhc_vid, zhc_loop);
      }
    }
  });
});