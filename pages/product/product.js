// pages/product/product.js
const app = getApp();
console.log('所有页面路径:', app.globalData.pages);
Page({
    data: {
        productId: '', // 商品ID
        productInfo: {}, // 商品信息
        productImages: [], // 商品主图
        detailImages: [], // 详情图片
        countdownTime: '00:00:00', // 倒计时
        countdown2: 9,
        cartCount: 0, // 购物车数量
        currentCount: 0, // 当前商品在购物车中的数量
        showSharePanel: false,
        shareUserId:'',
        pulseClass: '',
        _isPageActive: false,
        showPosterModal: false,
        posterPath: '',
    },

    onLoad: function(options) {
        const that = this;
        // 处理两种进入方式
        if (options.id) {
            // 方式1：从分享链接进入
            this.setData({ 
                productId: options.id,
                shareUserId: options.shareUserId || ''
            });
            console.log('通过分享链接进入，信息:', {
                shareUserId: options.shareUserId,
                productId: options.id
            });
        } else if (options.scene) {
            // 方式2：从小程序码进入，需要解码scene参数
            const scene = decodeURIComponent(options.scene);
            // 假设scene格式为：productId=xxx&shareUserId=xxx
            const sceneParams = this.parseSceneParams(scene);
            this.setData({ 
                productId: sceneParams.productId,
                shareUserId: sceneParams.shareUserId || ''
            });
            console.log('通过小程序码进入，信息:', {
                shareUserId: sceneParams.shareUserId,
                productId: sceneParams.productId
            });
        }
        // 确保静默登录完成
        app.globalData.loginPromise.then(() => {
            console.log('product页面登录完成，user_id:', {
               user_id: app.globalData.user_id,
               openid: app.globalData.openid
            });
            
            // 加载商品详情
            that.loadProductDetail();
            
            // 加载购物车数量
            that.loadCartCount();
            
        }).catch((err) => {
            console.error('product页面登录失败:', err);
            // 即使登录失败也尝试加载商品详情
            that.loadProductDetail();
        });
                
        wx.showShareMenu({
            menus: ['shareAppMessage', 'shareTimeline']
        });
    },

    onShow: function() {
        this._isPageActive = true;
        app.globalData.loginPromise.then(() => {
            this.loadCartCount();
        }).catch((err) => {
            console.error('product页面登录失败:', err);
        });
    },
    onUnload: function() {
        this._isPageActive = false;
        app.clearPageTimers(this);
    },

    onHide: function() {
        this._isPageActive = false;
        app.clearPageTimers(this);
    },
    // 解析scene参数
    parseSceneParams: function(scene) {
        const params = {};
        const pairs = scene.split('&');
        pairs.forEach(pair => {
            const [key, value] = pair.split('=');
            if (key && value) {
                params[key] = value;
            }
        });
        return params;
    },
    // 创建分享海报
    createSharePoster() {
        // 隐藏分享面板
        this.hideSharePanel();
        
        // 显示加载提示
        wx.showLoading({
            title: '生成海报中...',
            mask: true
        });
        
        // 开始绘制海报
        this.drawSharePoster();
    },
    //获取带参数的小程序码
    getMiniProgramQRCode() {
        return new Promise((resolve, reject) => {
            const currentUserId = app.globalData.user_id; // 当前用户的user_id
            wx.request({
                url: 'https://www.chtuan.com/api/getMiniProgramQRCode.php', // 替换为您的PHP API地址
                method: 'POST',
                data: {
                    productid: this.data.productId,
                    shareid: currentUserId,
                    page: 'pages/product/product',
                    width: 280
                },
                success: (res) => {
                    if (res.data.code === 0 && res.data.data && res.data.data.qrCodeUrl) {
                        // PHP返回的是base64格式的图片，可以直接使用
                        resolve(res.data.data.qrCodeUrl);
                    } else {
                        reject(new Error(res.data.message || '获取小程序码失败'));
                    }
                },
                fail: (err) => {
                    reject(new Error(`请求小程序码API失败: ${err.errMsg}`));
                }
            });
        });
    },
    // 小程序码占位符函数
    drawQRCodePlaceholder(ctx, x, y, size) {
        // 绘制外框
        ctx.setFillStyle('#1aad19');
        this.drawRoundRect(ctx, x, y, size, size, 5);
        ctx.fill();
        
        // 绘制内部白色区域
        ctx.setFillStyle('#ffffff');
        this.drawRoundRect(ctx, x + 5, y + 5, size - 10, size - 10, 3);
        ctx.fill();
        
        // 绘制文字
        ctx.setFillStyle('#1aad19');
        ctx.setFontSize(10);
        ctx.setTextAlign('center');
        ctx.fillText('小程序', x + size / 2, y + size / 2 - 5);
        ctx.fillText('码', x + size / 2, y + size / 2 + 8);
    },

    // 绘制分享海报
    async drawSharePoster() {
        try {
            // 获取系统信息，用于适配不同屏幕
            const systemInfo = wx.getWindowInfo();
            const screenWidth = systemInfo.screenWidth;
        
            // 设置canvas尺寸 - 海报宽度为屏幕宽度的90%，高度根据内容自适应
            const canvasWidth = screenWidth * 0.9;
            const canvasHeight = canvasWidth * 1.6; // 高度为宽度的1.6倍
        
            // 创建canvas上下文
            const ctx = wx.createCanvasContext('shareCanvas');
        
            // 1. 绘制背景
            ctx.setFillStyle('#ffffff');
            ctx.fillRect(0, 0, canvasWidth, canvasHeight);
        
            // 2. 绘制商品图片
            // 先下载商品图片到本地
            const productImage = await this.downloadImage(this.data.productImages[0]);
        
            // 绘制商品图片区域
            const imagePadding = 20;
            const imageWidth = canvasWidth - imagePadding * 2;
            const imageHeight = imageWidth; 
        
            // 绘制图片圆角矩形背景
            ctx.setFillStyle('#f8f8f8');
            this.drawRoundRect(ctx, imagePadding, imagePadding, imageWidth, imageHeight, 10);
            ctx.fill();
        
            // 绘制商品图片
            ctx.save();
            this.drawRoundRect(ctx, imagePadding, imagePadding, imageWidth, imageHeight, 10);
            ctx.clip();
            ctx.drawImage(productImage, imagePadding, imagePadding, imageWidth, imageHeight);
            ctx.restore();
        
            // 3. 绘制商品标题
            const titleTop = imagePadding + imageHeight + 20;
            ctx.setFontSize(18);
            ctx.setFillStyle('#333333');
            ctx.setTextAlign('left');
        
            // 处理标题换行
            const title = this.data.productInfo.os_showTitle;
            const titleLines = this.wrapText(ctx, title, imagePadding, canvasWidth - imagePadding * 2, 18);
            titleLines.forEach((line, index) => {
                ctx.fillText(line, imagePadding, titleTop + index * 24);
            });
        
            // 4. 绘制商品描述
            const descTop = titleTop + titleLines.length * 24 + 10;
            ctx.setFontSize(14);
            ctx.setFillStyle('#666666');
            
            const desc =`商品规格：${this.data.productInfo.os_standard}`;
            const descLines = this.wrapText(ctx, desc, imagePadding, canvasWidth - imagePadding * 2, 14);
            descLines.forEach((line, index) => {
                ctx.fillText(line, imagePadding, descTop + index * 20);
            });
        
            // 5. 绘制价格区域
            const priceTop = descTop + descLines.length * 20 + 15;
            ctx.setFontSize(20);
            ctx.setFillStyle('#ff4444');
            ctx.fillText(`¥${this.data.productInfo.os_price}`, imagePadding, priceTop);
        
            // 绘制原价（带删除线）
            ctx.setFontSize(14);
            ctx.setFillStyle('#999999');
            const currentPriceWidth = ctx.measureText(`¥${this.data.productInfo.os_originalPrice}`).width;
            ctx.fillText(`¥${this.data.productInfo.os_originalPrice}`, imagePadding + currentPriceWidth, priceTop - 2);
        
            // 绘制删除线
            const originalPriceWidth = ctx.measureText(`¥${this.data.productInfo.os_originalPrice}`).width;
            ctx.beginPath();
            ctx.moveTo(imagePadding + currentPriceWidth + 10, priceTop - 5);
            ctx.lineTo(imagePadding + currentPriceWidth + 10 + originalPriceWidth, priceTop - 5);
            ctx.setStrokeStyle('#999999');
            ctx.stroke();
        
            // 6. 获取并绘制小程序码
            const qrCodeTop = priceTop -40;
            const qrCodeSize = 80;
            const qrCodeX = canvasWidth - imagePadding - qrCodeSize;
            
            // 获取带参数的小程序码
            try {
                const qrCodePath = await this.getMiniProgramQRCode();
                ctx.drawImage(qrCodePath, qrCodeX, qrCodeTop, qrCodeSize, qrCodeSize);
            } catch (error) {
                console.error('获取小程序码失败:', error);
                // 绘制小程序码占位符
                this.drawQRCodePlaceholder(ctx, qrCodeX, qrCodeTop, qrCodeSize);
            }
        
            // 7. 绘制提示文字
            ctx.setFontSize(12);
            ctx.setFillStyle('#999999');
            ctx.setTextAlign('right');
            ctx.fillText('长按识别小程序码', qrCodeX + qrCodeSize + 5, qrCodeTop + qrCodeSize + 15);
        
            // 8. 绘制底部提示
            const bottomText1 = '分享自全城团小程序';
            const bottomText2 = '全城一起团    购物真省钱';
            ctx.setFontSize(12);
            ctx.setFillStyle('#999999');
            ctx.setTextAlign('center');
            // 计算两行文本的位置
            const lineHeight = 16; // 行高
            const totalHeight = lineHeight * 2; // 两行总高度
            const bottomMargin = 20; // 底部边距

           // 绘制第一行
            ctx.fillText(bottomText1, canvasWidth / 2, canvasHeight - bottomMargin - lineHeight -5);
            // 绘制第二行
            ctx.fillText(bottomText2, canvasWidth / 2, canvasHeight - bottomMargin);
        
            // 绘制canvas
            ctx.draw(false, () => {
                // 将canvas内容转换为图片
                this.canvasToImage(canvasWidth, canvasHeight);
            });
        
        } catch (error) {
            console.error('绘制海报失败:', error);
            wx.hideLoading();
            wx.showToast({
                title: '生成海报失败，请重试',
                icon: 'none'
            });
        }
    },
    // 将canvas转换为图片
    canvasToImage(canvasWidth, canvasHeight) {
        wx.canvasToTempFilePath({
        canvasId: 'shareCanvas',
        x: 0,
        y: 0,
        width: canvasWidth,
        height: canvasHeight,
        destWidth: canvasWidth * 2, // 提高图片质量
        destHeight: canvasHeight * 2,
        success: (res) => {
            // 保存图片到相册
            this.saveImageToPhotos(res.tempFilePath);
        },
        fail: (err) => {
            console.error('canvas转图片失败:', err);
            wx.hideLoading();
            wx.showToast({
                title: '生成图片失败',
                icon: 'none'
            });
        }
        });
    },
    // 保存图片到相册
    saveImageToPhotos(tempFilePath) {
        // 先获取相册授权
        wx.getSetting({
            success: (res) => {
                if (!res.authSetting['scope.writePhotosAlbum']) {
                // 没有授权，请求授权
                wx.authorize({
                    scope: 'scope.writePhotosAlbum',
                    success: () => {
                        // 授权成功，保存图片
                        this.doSaveImage(tempFilePath);
                    },
                    fail: () => {
                        // 授权失败，提示用户手动开启
                        wx.hideLoading();
                        wx.showModal({
                            title: '保存图片失败',
                            content: '需要您授权保存图片到相册',
                            confirmText: '去设置',
                            success: (res) => {
                            if (res.confirm) {
                                wx.openSetting();
                            }
                            }
                        });
                    }
                });
                } else {
                    // 已经授权，直接保存
                    this.doSaveImage(tempFilePath);
                }
            }
        });
    },
     // 执行保存图片操作
    doSaveImage(tempFilePath) {
        wx.saveImageToPhotosAlbum({
            filePath: tempFilePath,
            success: () => {
                wx.hideLoading();
                // 显示海报预览
                this.setData({
                    posterPath: tempFilePath,
                    showPosterModal: true
                });
            },
            fail: (err) => {
                console.error('保存图片失败:', err);
                wx.hideLoading();
                wx.showToast({
                    title: '保存失败，请重试',
                    icon: 'none'
                });
            }
        });
    },
    // 关闭海报预览模态框
    closePosterModal() {
        this.setData({
            showPosterModal: false
        });
    },
    // 下载网络图片到本地
    downloadImage(url) {
        return new Promise((resolve, reject) => {
            wx.downloadFile({
                url: url,
                success: (res) => {
                    if (res.statusCode === 200) {
                        resolve(res.tempFilePath);
                    } else {
                        reject(new Error('下载图片失败'));
                    }
                },
                fail: reject
            });
        });
    },
    // 绘制圆角矩形路径
    drawRoundRect(ctx, x, y, width, height, radius) {
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + width - radius, y);
        ctx.arcTo(x + width, y, x + width, y + radius, radius);
        ctx.lineTo(x + width, y + height - radius);
        ctx.arcTo(x + width, y + height, x + width - radius, y + height, radius);
        ctx.lineTo(x + radius, y + height);
        ctx.arcTo(x, y + height, x, y + height - radius, radius);
        ctx.lineTo(x, y + radius);
        ctx.arcTo(x, y, x + radius, y, radius);
        ctx.closePath();
    },

    // 文本换行处理
    wrapText(ctx, text, x, maxWidth, fontSize) {
        const words = text.split('');
        const lines = [];
        let currentLine = words[0];
        
        for (let i = 1; i < words.length; i++) {
            const word = words[i];
            const width = ctx.measureText(currentLine + word).width;
            if (width < maxWidth) {
                currentLine += word;
            } else {
                lines.push(currentLine);
                currentLine = word;
            }
        }
        lines.push(currentLine);
        
        // 如果行数超过2行，则省略后面的内容
        if (lines.length > 2) {
            let lastLine = lines[1];
            while (ctx.measureText(lastLine + '...').width > maxWidth && lastLine.length > 0) {
                lastLine = lastLine.substring(0, lastLine.length - 1);
            }
            lines[1] = lastLine + '...';
            return lines.slice(0, 2);
        }
        
        return lines;
    },
    // 启动计时器
    startCountdownTimers: function(endTime) {
        // 启动单个商品倒计时
        app.startSingleCountdown(this, endTime);
        // 启动循环倒计时
        app.startLoopCountdown(this);
    },
    // 更新计时器2
    updateCountdown2: function() {
        if (!this._isPageActive) return;
        try {
            const result = app.updateCountdown2(this.data.countdown2);
            if (!result || result.newCountdown === undefined) {
                console.warn('updateCountdown2 返回了无效结果');
                return;
            }
            if (result.triggerPulse) {
                this.setData({
                    pulseClass: 'pulse'
                });
                
                if (this.pulseTimeout) {
                    clearTimeout(this.pulseTimeout);
                }
                
                this.pulseTimeout = setTimeout(() => {
                    if (this._isPageActive) {
                        this.setData({
                            pulseClass: ''
                        });
                    }
                    this.pulseTimeout = null;
                }, 500);
            }
            
            this.setData({
                countdown2: result.newCountdown
            });
        }catch (error) {
            console.error('updateCountdown2 错误：', error);
        }
    },

    onShareButtonTap(){
        this.showShareOptions();
    },
    // 显示分享面板
    showShareOptions() {
        this.setData({
            showSharePanel: true
        });
    },

    // 隐藏分享面板
    hideSharePanel() {
        this.setData({
            showSharePanel: false
        });
    },

    // 加载商品详情
    loadProductDetail: function() {
        const that = this;
               
        wx.request({
            url: 'https://www.chtuan.com/api/product.php',
            method: 'GET',
            data: {
                id: that.data.productId
            },
            success: function(res) {
                wx.hideLoading();
                if (res.data.success) {
                    const productData = res.data.data;
                    const imageCount = parseInt(productData.cat_imglength) + 1;
                    
                    that.setData({
                        productInfo: productData,
                        productImages: that.generateProductImages(productData.cat_imgPath,imageCount),
                        detailImages: that.generateDetailImages(productData.cat_imgPath,imageCount)
                    });
                    that.startCountdown(productData.os_everyEndTime);
                    console.log(productData);
                } else {
                    wx.showToast({ title: '商品不存在', icon: 'none' });
                    setTimeout(() => {
                        wx.navigateBack();
                    }, 1500);
                }
            },
            fail: function() {
                wx.hideLoading();
                wx.showToast({ title: '网络错误', icon: 'none' });
            }
        });
    },

    // 生成商品主图数组
    generateProductImages: function(imgPath,imageCount) {
        const images = [];
        const baseUrl = 'https://www.chtuan.com/includes/';
        // 主图（第0张）一定存在
        for (let i = 0; i < imageCount; i++) {
            images.push(`${baseUrl}${imgPath}_${i}.png`);
        }
        
        return images;
    },

    // 生成详情图片数组
    generateDetailImages: function(imgPath,imageCount) {
        const images = [];
        // 详情图（1-5）
        for (let i = 0; i < imageCount; i++) {
            images.push(`https://www.chtuan.com/includes/${imgPath}_${i}.png`);
        }
        return images.filter(url => {
            // 在实际应用中，应该先检查图片是否存在
            return true;
        });
    },
    // 开始倒计时
    startCountdown: function(Time) {
        const that = this;
        const formatEndTime = app.parseDate(Time);
        const endTime = formatEndTime.getTime();
        function updateCountdown() {
            const now = new Date().getTime();
            const timeLeft = endTime - now;
            
            if (timeLeft <= 0) {
                that.setData({ countdownTime: '已结束' });
                return;
            }
            
            const hours = Math.floor(timeLeft / (1000 * 60 * 60));
            const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((timeLeft % (1000 * 60)) / 1000);
            
            that.setData({
                countdownTime: `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
            });
            
            setTimeout(updateCountdown, 1000);
        }
        
        updateCountdown();
        // 启动第二个倒计时（独立运行，不受第一个影响）
        that.timer2 = setInterval(() => {
            if (that && that.updateCountdown2) {
                that.updateCountdown2();
            }
        }, 100);
    },

    // 加载购物车数量
    loadCartCount: function() {
        const that = this;
        const user_id = app.globalData.user_id;
        if (!user_id) {
            console.log('未登录，跳过获取购物车数量');
            this.setData({
                cartCount: 0,
                currentCount: 0
            });
            return;
        }
        wx.request({
            url: 'https://www.chtuan.com/api/get_procudt_cartAmount.php',
            method: 'GET',
            data: {
                user_id: user_id,
                product_id: that.data.productId
            },
            success: function(res) {
                if (res.data && res.data.success) {
                    const buyNum = res.data.buyNum || 0;
                    
                    that.setData({
                    
                        currentCount: buyNum 
                    });
                    
                } else {
                    console.error('获取购物车总数失败:', res.data);
                    that.setData({
                        cartCount: 0,
                        currentCount: 0
                    });
                }
            },
            fail: function(err) {
                console.error('请求购物车总数失败:', err);
                that.setData({
                    cartCount: 0,
                    currentCount: 0
                });
            }
        });      
    },

    // 图片预览
    previewImage: function(e) {
        const index = e.currentTarget.dataset.index;
        const urls = [...this.data.productImages, ...this.data.detailImages];
        wx.previewImage({
            current: urls[index],
            urls: urls
        });
    },
    // 用户点击右上角分享
    onShareAppMessage: function() {
        const currentUserId = app.globalData.user_id; // 当前用户的user_id

        let sharePath = `/pages/product/product?id=${this.data.productId}`;
        if (currentUserId) {
            sharePath += `&shareUserId=${currentUserId}`;
        }
        return {
            title: `仅${this.data.productInfo.os_price}元 | ${this.data.productInfo.os_showTitle} 👉快来一起团！`,
            path: sharePath,
            imageUrl: this.data.productImages[0]
        };
    },
    // 分享到朋友圈
    onShareTimeline: function() {
        return {
            title: this.data.productInfo.showTitle,
            imageUrl: this.data.productImages[0]
        };
    },

    // 返回首页
    goToHome: function() {
        wx.switchTab({
            url: '/pages/index/index'
        });
    },

    // 前往购物车
    goToCart: function() {
        wx.switchTab({
            url: '/pages/cart/cart'
        });
    },

    // 加入购物车
    addProductToCart: function() {
        const currentUserId = app.globalData.user_id; ;
        const product_id = this.data.productId;
        const currentCount = this.data.currentCount;
        if (!currentUserId || !product_id) {
            wx.showToast({
                title: '请先登录',
                icon: 'none'
            });
            return;
        }
        // 判断是否通过分享进入且当前商品数量为0
        let shareUserId = null;
        if (currentCount === 0 && this.data.shareUserId) {
            // 只有当首次加入购物车且存在分享人ID时才记录
            shareUserId = this.data.shareUserId;
            console.log('通过分享进入，记录分享人ID:', shareUserId, '当前用户:', currentUserId);
        }
        app.updateCartInDatabase(product_id, 1, shareUserId).then((res) => {
            if (res.success) {
                this.setData({
                    currentCount: currentCount + 1
                });
                wx.showToast({
                    title: '已加入购物车',
                    icon: 'success',
                    duration: 1500
                });
            } else {
                // 可以添加用户提示，例如：
                wx.showToast({
                    title: res.message,
                    icon: 'none',
                    duration: 2000
                });
            }
        }).catch(err => {
            // 网络错误提示
            wx.showToast({
                title: '网络错误，请重试',
                icon: 'none',
                duration: 2000
            });
        });
    },
    
   
});