// app.js
App({
    globalData: {
        loginPromise: null,
        openid: '',
        unionid: '',
        user_id: '',
        usr_areaCode: '',
        cartTotalCount: 0
    },
    onLaunch() {
        this.initLogin();
    },
    onShow() {
        this.handleAppShow();
    },
    // 初始化登录
    initLogin: function() {
        // 先检查本地是否有有效的登录信息
        const hasValidLocalLogin = this.checkLocalLogin();
        if (hasValidLocalLogin) {
            // 从本地存储恢复登录状态
            this.restoreLoginFromStorage();
            this.globalData.loginPromise = Promise.resolve(this.getLoginData());
        } else {
            this.globalData.loginPromise = this.silentLogin();
        }
    },
    // 处理小程序显示
    handleAppShow: function() {
        // 只有当从后台唤醒且超过一定时间才检查登录
        if (this.shouldCheckLoginOnShow()) {
            this.checkLoginStatus();
        }
    },
    // 检查本地登录状态
    checkLocalLogin: function() {
        const openid = wx.getStorageSync('openid');
        const loginTime = wx.getStorageSync('login_time');
        
        if (!openid || !loginTime) return false;
        
        // 检查是否在有效期内（例如7天内）
        const currentTime = Date.now();
        const validPeriod = 7 * 24 * 60 * 60 * 1000; // 7天
        
        return (currentTime - loginTime) < validPeriod;
    },
    // 从本地存储恢复登录状态
    restoreLoginFromStorage: function() {
        this.globalData.openid = wx.getStorageSync('openid');
        this.globalData.unionid = wx.getStorageSync('unionid');
        this.globalData.user_id = wx.getStorageSync('user_id');
        this.globalData.usr_areaCode = wx.getStorageSync('usr_areaCode');
    },
    // 获取登录数据
    getLoginData: function() {
        return {
            openid: this.globalData.openid,
            unionid: this.globalData.unionid,
            user_id: this.globalData.user_id,
            usr_areaCode: this.globalData.usr_areaCode
        };
    },
    // 判断是否需要在 onShow 时检查登录
    shouldCheckLoginOnShow: function() {
        const lastActiveTime = wx.getStorageSync('last_active_time');
        const currentTime = Date.now();
        
        // 如果上次活跃时间超过30分钟，检查登录
        if (!lastActiveTime || (currentTime - lastActiveTime) > 30 * 60 * 1000) {
            wx.setStorageSync('last_active_time', currentTime);
            return true;
        }
        
        wx.setStorageSync('last_active_time', currentTime);
        return false;
    },
    // 检查登录状态
    checkLoginStatus: function() {
        // 这里可以添加更复杂的登录状态检查逻辑
        if (!this.checkLocalLogin()) {
            this.globalData.loginPromise = this.silentLogin();
        }
    },
    // 静默登录 - 返回 Promise
    silentLogin() {
        return new Promise((resolve, reject) => {           
            wx.login({
                success: (loginRes) => {
                    if (loginRes.code) { 
                        // 调用静默登录接口
                        wx.request({
                            url: 'https://www.chtuan.com/api/silent_login.php',
                            method: 'POST',
                            data: {
                                code: loginRes.code
                            },
                            success: (apiRes) => {
                                if (apiRes.data && apiRes.data.success) {
                                    const { openid, unionid, user_id, usr_areaCode } = apiRes.data;
                                    // 存储到 globalData
                                    this.globalData.openid = openid;
                                    this.globalData.unionid = unionid;
                                    this.globalData.user_id = user_id;
                                    this.globalData.usr_areaCode = usr_areaCode;
                                    
                                    // 存储到本地
                                    wx.setStorageSync('openid', openid);
                                    if (unionid) {
                                        wx.setStorageSync('unionid', unionid);
                                    }
                                    wx.setStorageSync('user_id', user_id);
                                    wx.setStorageSync('usr_areaCode', usr_areaCode);
                                                                        
                                    // 解析 Promise，返回用户数据
                                    resolve({
                                        openid,
                                        unionid,
                                        user_id,
                                        usr_areaCode,
                                        success: true
                                    });
                                    
                                } else {
                                    console.error('❌ 静默登录 API 返回失败:', apiRes.data);
                                    
                                    // 显示错误提示
                                    wx.showToast({
                                        title: '登录失败',
                                        icon: 'none'
                                    });
                                    
                                    // 拒绝 Promise
                                    reject(new Error('API返回登录失败'));
                                }
                            },
                            fail: (apiErr) => {
                                console.error('❌ 静默登录 API 请求失败:', apiErr);
                                
                                wx.showToast({
                                    title: '网络错误',
                                    icon: 'none'
                                });
                                
                                // 拒绝 Promise
                                reject(new Error('网络请求失败'));
                            }
                        });
                        
                    } else {
                        console.error('❌ 获取登录 code 失败:', loginRes);
                        
                        // 拒绝 Promise
                        reject(new Error('获取登录code失败'));
                    }
                },
                fail: (loginErr) => {
                    console.error('❌ wx.login 失败:', loginErr);
                    
                    // 拒绝 Promise
                    reject(new Error('微信登录失败'));
                }
            });
        });
    },
    //验证手机号格式函数
	isMobile: function(mobile) {
		const cleanedMobile = mobile.replace(/\s/g, '');
		const mobileReg = /^1[3-9]\d{9}$/;
		return mobileReg.test(cleanedMobile);
	},
    //格式化日期时间为兼容格式
    parseDate(dateStr) {
        let parts = dateStr.split(/[- :]/);
        let year = parseInt(parts[0]);
        let month = parseInt(parts[1]) - 1; // 月份从0开始
        let day = parseInt(parts[2]);
        let hour = parseInt(parts[3]);
        let minute = parseInt(parts[4]);
        let second = parseInt(parts[5]);
        
        return new Date(Date.UTC(year, month, day, hour, minute, second));
    },
    // 计算秒杀倒计时
    calculateCountdown: function(endTime) {
        if (!endTime) {
            console.error('calculateCountdown: endTime is undefined');
            return '时间无效'; // 或适当的默认值
        }
        const formatEndTime = this.parseDate(endTime);
        const now = new Date().getTime();
        const end = formatEndTime.getTime();
        const diff = end - now;
        
        if (diff <= 0) {
            return "已结束";
        }
        
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);
        
        return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    },
    // 更新计时器2（9到0循环）
    updateCountdown2: function(currentCountdown) {
        if (typeof currentCountdown !== 'number') {
           currentCountdown = 9;
       }
        let newCountdown = currentCountdown - 1;
        let triggerPulse = false;
        
        if (newCountdown < 0) {
            newCountdown = 9;
            triggerPulse = true;
        }
        
        return {
            newCountdown: newCountdown,
            triggerPulse: triggerPulse
        };
    },
    /**
     * 启动商品列表倒计时（用于index页面）
     */
    startCommodityListCountdown: function(page) {
        if (page.countdownTimer) {
            clearInterval(page.countdownTimer);
        }
        
        page.countdownTimer = setInterval(() => {
            if (!page || !page.data || typeof page.setData !== 'function') return;
            
            try {
                const commodityList = page.data.commodityList.map(item => {
                    return {
                        ...item,
                        countdown: this.calculateCountdown(item.seckillEndTime)
                    };
                });
                
                page.setData({
                    commodityList: commodityList
                });
            } catch (error) {
                console.warn('商品倒计时更新失败:', error);
            }
        }, 1000);
    },

    /**
     * 启动单个商品倒计时（用于product页面）
     */
    startSingleCountdown: function(page, endTime) {
        if (page.countdownTimer) {
            clearInterval(page.countdownTimer);
        }
        
        const formatEndTime = this.parseDate(endTime);
        const endTimeMs = formatEndTime.getTime();
        
        page.countdownTimer = setInterval(() => {
            if (!page || !page.data || typeof page.setData !== 'function') return;
            
            try {
                const countdownTime = this.calculateCountdown(endTime);
                page.setData({
                    countdownTime: countdownTime
                });
            } catch (error) {
                console.warn('单个商品倒计时更新失败:', error);
            }
        }, 1000);
    },
    /**
     * 启动循环倒计时（计时器2）
     */
    startLoopCountdown: function(page) {
        if (page.loopTimer) {
            clearInterval(page.loopTimer);
        }
        
        page.loopTimer = setInterval(() => {
            if (!page || !page.data || typeof page.setData !== 'function') return;
            
            try {
                if (typeof page.updateCountdown2 === 'function') {
                    page.updateCountdown2();
                }
            } catch (error) {
                console.warn('循环倒计时更新失败:', error);
            }
        }, 100);
    },
/**
     * 清理页面所有计时器
     */
    clearPageTimers: function(page) {
        if (page.countdownTimer) {
            clearInterval(page.countdownTimer);
            page.countdownTimer = null;
        }
        if (page.loopTimer) {
            clearInterval(page.loopTimer);
            page.loopTimer = null;
        }
        if (page.pulseTimeout) {
            clearTimeout(page.pulseTimeout);
            page.pulseTimeout = null;
        }
    },
    // 更新购物车总数量
    updateCartTotalCount: function() {
        const that = this;
        const user_id = this.globalData.user_id;
        
        if (!user_id) {
            return;
        }
        
        wx.request({
            url: 'https://www.chtuan.com/api/get_cart_total.php',
            method: 'GET',
            data: {
                user_id: user_id
            },
            success: function(res) {
                if (res.data && res.data.success) {
                    const totalCount = res.data.total_count || 0;
                    
                    that.globalData.cartTotalCount = totalCount;
                    
                    // 设置tabBar徽标
                    if (totalCount > 0) {
                        wx.setTabBarBadge({
                            index: 1, // 购物车页面的tabBar索引，根据实际情况调整
                            text: totalCount > 99 ? '99+' : totalCount.toString()
                        });
                    } else {
                        wx.removeTabBarBadge({
                            index: 1
                        });
                    }
                }
            },
            fail: function(err) {
                console.error('获取购物车总数失败:', err);
            }
        });
    },
    // 更新购物车到数据库
    updateCartInDatabase: function(productId, changeCount,shareUserId) {
        const that = this;
        const user_id = this.globalData.user_id;
        return new Promise((resolve, reject) => {
            if (!user_id) {
                reject(new Error('用户未登录'));
                return;
            }
            
            wx.request({
                url: 'https://www.chtuan.com/api/update_cart.php',
                method: 'POST',
                data: {
                    user_id: user_id,
                    product_id: productId,
                    change_count: changeCount,
                    share_user_id:shareUserId
                },
                success: function(res) {
                    if (res.data && res.data.success) {
                        resolve(res.data);
                    } else {
                        resolve(res.data);
                    }
                },
                fail: function(err) {
                    reject(err);
                }
            });
        });
    },
    // 从购物车删除商品
    removeFromCart: function(productIds, callback) {
        const that = this;
        wx.request({
        url: 'https://www.chtuan.com/api/remove_cart_items.php',
        method: 'POST',
        data: {
            user_id: that.globalData.user_id,
            product_ids: productIds
        },
        success: function(res) {
            if (res.data.code === 200) {
            // 更新购物车数量
            that.updateCartTotalCount();
                if (callback) callback(true);
            } else {
                if (callback) callback(false, res.data.message);
            }
        },
        fail: function(err) {
            if (callback) callback(false, '网络错误');
        }
        });
    }
});

