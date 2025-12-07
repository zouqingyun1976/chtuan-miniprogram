// pages/order/confirm.js
const app = getApp();

Page({
    data: {
        items: [], // 商品列表
        picker: {}, // 取件人信息
        remark: '', // 订单备注
        totalAmount: 0, // 商品总金额
        shippingFee: 0, // 运费
        actualAmount: 0, // 实付金额
        isPaying: false, // 支付中状态
        showPaymentModal: false, // 显示支付确认弹窗
        orderId: null
    },

    onLoad: function(options) {
        this.initPageData(options);
    },

    // 初始化页面数据
    initPageData: function(options) {
        try {
        // 解析URL参数
        const items = JSON.parse(options.items || '[]');
        const picker = JSON.parse(options.picker || '{}');
        
        this.setData({
            items: items,
            picker: picker
        });

        // 计算金额
        this.calculateAmount();
        
        } catch (error) {
        console.error('初始化页面数据失败:', error);
        wx.showToast({
            title: '数据加载失败',
            icon: 'none'
        });
        
        // 返回上一页
        setTimeout(() => {
            wx.navigateBack();
        }, 1500);
        }
    },

  // 计算金额
  calculateAmount: function() {
    const items = this.data.items;
    
    // 计算商品总金额
    let totalAmount = 0;
    items.forEach(item => {
      totalAmount += item.price * item.quantity;
    });
    
    // 计算运费（这里可以根据业务逻辑调整）
    const shippingFee = totalAmount > 0 ? 0 : 0; // 示例：满0元包邮
    
    // 计算实付金额
    const actualAmount = totalAmount + shippingFee;
    
    this.setData({
      totalAmount: totalAmount.toFixed(2),
      shippingFee: shippingFee.toFixed(2),
      actualAmount: actualAmount.toFixed(2)
    });
  },

    // 备注输入
    onRemarkInput: function(e) {
        this.setData({
            remark: e.detail.value
        });
    },
    
    // 处理支付
    handlePayment: function() {
        if (!this.data.picker || !this.data.picker.name || !this.data.picker.mobile) {
            wx.showToast({
                title: '请完善取件人信息',
                icon: 'none'
            });
            return;
        }
        if (this.data.items.length === 0) {
            wx.showToast({
                title: '商品不能为空',
                icon: 'none'
            });
            return;
        }
        // 显示支付确认弹窗
        this.setData({
            showPaymentModal: true
        });
    },
    
    // 隐藏支付弹窗
    hidePaymentModal: function() {
        this.setData({
        showPaymentModal: false
        });
    },

    // 确认支付
    confirmPayment: function() {
        const that = this;
        // 设置支付中状态
        this.setData({
            isPaying: true,
            showPaymentModal: false
        });
        
        // 显示加载中
        wx.showLoading({
            title: '支付中...',
            mask: true
        });
        
        // 准备订单数据
        const orderData = {
            userInfo: {
                openid: app.globalData.openid,
            },
            user_id: app.globalData.user_id,
            items: this.data.items,
            ship_add_id: this.data.picker.add_id,
            totalAmount: this.data.totalAmount,
            actualAmount: this.data.actualAmount,
            remark: this.data.remark || '',
            userId: app.globalData.user_id,
            timestamp: new Date().getTime()
        };        
        // 调用支付API
        wx.request({
            url: 'https://www.chtuan.com/api/create_order.php',
            method: 'POST',
            data: orderData,
            header: {
                'content-type': 'application/json'
            },
            success: function(res) {
                if (res.data && res.data.code === 200) {
                    const payParams = res.data.data;
                    wx.requestPayment({
                        // 将后端返回的参数对应填入
                        'timeStamp': payParams.timestamp.toString(), // 时间戳必须是字符串
                        'nonceStr': payParams.nonceStr, // 随机字符串
                        'package': payParams.package, // 格式如：'prepay_id=wx...'
                        'signType': payParams.signType, // 应为 'RSA'
                        'paySign': payParams.paySign, // 支付签名
                        'success': function (payRes) {
                            wx.showToast({ 
                                title: '支付成功', 
                                icon: 'success' ,
                                duration: 2000 
                            });
                            // 这里可以跳转到订单成功页
                            setTimeout(() => {
                                wx.switchTab({
                                    url: '/pages/cart/cart' // 根据你实际的购物车页面路径调整
                                });
                            }, 2000);
                        },
                        'fail': function (failRes) {
                        
                            if (failRes.errMsg && failRes.errMsg.indexOf('cancel') > -1) {
                                wx.showToast({ title: '支付已取消', icon: 'none' });
                            } else {
                                wx.showToast({ title: '支付失败，请重试', icon: 'none' });
                            }
                            setTimeout(() => {
                                wx.switchTab({
                                    url: '/pages/cart/cart' // 根据你实际的购物车页面路径调整
                                });
                            }, 1500);
                            // 注意：支付失败后，订单仍为“未支付”状态
                            // 可以引导用户留在当前页或返回订单列表
                        }
                    });
                   
                } else {
                    // 处理下单失败的情况
                    wx.showModal({
                        title: '下单失败',
                        content: res.data.message,
                        showCancel: false
                    });
                    that.setData({ isPaying: false });
                }
            },
            fail: function(err) {
                wx.hideLoading();
                that.setData({ isPaying: false });
                console.error('网络请求失败:', err);
                wx.showModal({
                    title: '网络错误',
                    content: '请检查网络连接',
                    showCancel: false
                });
                setTimeout(() => {
                    wx.switchTab({
                        url: '/pages/cart/cart' // 根据你实际的购物车页面路径调整
                    });
                }, 1500);
            }
        });
    },
    /* 
    // 订单成功处理
    handleOrderSuccess: function() {
        // 显示成功提示
        wx.showToast({
            title: '下单成功',
            icon: 'success',
            duration: 2000
        });
        
        // 清理购物车
        this.clearCartItems();
        
        // 跳转到订单详情
        setTimeout(() => {
            if (this.data.orderId) {
                wx.redirectTo({
                    url: `/pages/order/detail?orderId=${this.data.orderId}&status=paid`
                });
            } else {
                wx.switchTab({
                    url: '/pages/user/user'
                });
            }
        }, 1500);
    },
     */

    // 清理购物车
    clearCartItems: function() {
        const productIds = this.data.items.map(item => item.id || item.productId);
        const userId = app.globalData.user_id;
        
        if (productIds.length === 0 || !userId) return;
        
        // 异步清理，不阻塞主流程
        wx.request({
            url: 'https://www.chtuan.com/api/remove_cart_items.php',
            method: 'POST',
            data: {
                user_id: userId,
                product_ids: productIds
            },
            success: function(res) {
                if (res.data.code === 200) {
                    // 更新购物车数量
                    if (app.updateCartTotalCount) {
                        app.updateCartTotalCount();
                    }
                }
            },
            fail: function(err) {
                console.error('购物车清理失败:', err);
            }
        });
    },

    // 返回上一页
    onBack: function() {
        wx.navigateBack();
    }
});