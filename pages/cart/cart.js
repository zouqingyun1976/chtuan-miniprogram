// 购物车页面逻辑
const app = getApp();
Page({
  	data: {
		currentPicker: {},
		pickerList: [],
		cartItems: [], //购物车商品列表
		productId: '',
		// 弹窗显示状态
		showAddPicker: false,
		showEditPicker: false,
		showSwitchPicker: false,
		// 表单数据
		region: ['山东省','聊城市','东昌府区'],
		regionCodes: ['370000','371500','371502'],
		streets: [],
		streetIndex: 0,
		pickupSites: [],
		siteIndex: 0,
		siteId: '',
		newPicker: {},
		focusOnName: false,
		focusOnMobile: false,
		// 计算属性
		totalAmount: 0,
		checkedCount: 0,
		isAllChecked: true,
		
  	},

	onLoad: function() {
	//	this.calculateTotal();
		this.getDefaultPicker();
		this.loadStreetByCode(this.data.regionCodes[2]);
		this.loadCartData();
	},
	
	onShow: function() {
		this.getDefaultPicker();
		this.loadCartData();
		this.loadStreetByCode(this.data.regionCodes[2]);
		app.updateCartTotalCount();
	},
	// 获取默认取件人及相关信息
	getDefaultPicker: function() {
		const that = this;
		// 调用云函数或API获取数据
		wx.request({
			url: 'https://www.chtuan.com/api/get_default_picker.php', // 替换为您的实际API地址
			method: 'POST',
			data: {
				user_id : app.globalData.user_id
			},
			header: {
				'content-type': 'application/json'
			},
			success: function(res) {
				if (res.data.code === 200) {
					const data = res.data.data;
					if(!data.defaultPicker || !data.defaultPicker.name){
						that.setData({
							currentPicker: {
								name: '请添加取件人',
								mobile: ''
							}
						});
					}else{
						that.setData({
							currentPicker: data.defaultPicker
						});
					}
				} else {
					wx.showToast({
						title: res.data.message || '获取取件人信息失败',
						icon: 'none'
					});
				}
			},
			fail: function(err) {
				wx.showToast({
					title: '网络错误，请重试',
					icon: 'none'
				});
			}
		});
	},
	

	// 显示添加取件人弹窗
	showAddPicker: function() {
		this.setData({
			showAddPicker: true
		});
	},

	// 隐藏添加取件人弹窗
	hideAddPicker: function() {
		this.setData({
			showAddPicker: false
		});
	},

	// 显示修改取件人弹窗
	showEditPicker: function() {
		this.setData({
			showEditPicker: true
		});
	},

	// 隐藏修改取件人弹窗
	hideEditPicker: function() {
		this.setData({
			showEditPicker: false
		});
	},


	// 显示切换取件人弹窗
	showSwitchPicker: function() {
		const that = this;
		
		// 先显示弹窗
		this.setData({
			showSwitchPicker: true
		});
		console.log('用户id: ', app.globalData.user_id);
		// 获取取件人列表
		wx.request({
			url: 'https://www.chtuan.com/api/get_picker_list.php', // 需要创建这个接口
			method: 'POST',
			data: {
				user_id: app.globalData.user_id
			},
			header: {
				'content-type': 'application/json'
			},
			success: function(res) {
				console.log('取件人列表返回:', res.data);
				if (res.data.code === 200) {
					that.setData({
						pickerList: res.data.list || [] 
					});
				} else {
					wx.showToast({
						title: res.data.message || '获取取件人列表失败',
						icon: 'none'
					});
					that.setData({
						pickerList: []
					});
				}
			},
			fail: function(err) {
				wx.showToast({
					title: '网络错误，请重试',
					icon: 'none'
				});
				that.setData({
					pickerList: []
				});
				console.error('获取取件人列表失败:', err);
			}
		});
	},

	// 隐藏切换取件人弹窗
	hideSwitchPicker: function() {
		this.setData({
			showSwitchPicker: false
		});
	},

	// 地区选择变化
	onRegionChange: function(e) {
		const value = e.detail.value;
		const codes = e.detail.code;
		this.setData({
			region: value,
			regionCodes: codes
		});
		this.loadStreetByCode(codes[2]);
	},

	// 街道选择变化
	onStreetChange: function(e) {
		const index = e.detail.value;
  		const selectedStreet = this.data.streets[index];
		this.setData({
			streetIndex: index,
			selectedStreetId: selectedStreet.id
		});
		this.loadPickupSite(selectedStreet.id);
	},

	// 自提点选择变化
	onSiteChange: function(e) {
		this.setData({
			siteIndex: e.detail.value,
			siteId: this.data.pickupSites[e.detail.value].id
		});
	},

	// 取件人姓名输入
	onNameInput: function(e) {
		const name = e.detail.value.replace(/\s/g, '');
		this.setData({
			'newPicker.name': name
		});
	},

	// 取件人手机号输入
	onMobileInput: function(e) {
		const mobile = e.detail.value.replace(/\s/g, '');
		this.setData({
			'newPicker.mobile': mobile
		});
	},

	// 修改取件人姓名输入
	onEditNameInput: function(e) {
		this.setData({
		'currentPicker.name': e.detail.value
		});
	},

	// 修改取件人手机号输入
	onEditMobileInput: function(e) {
		this.setData({
		'currentPicker.mobile': e.detail.value
		});
	},

	// 提交添加取件人表单
	submitAddPicker: function(e) {
		const region = this.data.region;
		if(region.length !== 3){
			wx.showToast({
				title: '请选择地区',
				icon: 'none'
			});
			return;
		}
		 // 2. 验证街道选择
		if (!this.data.streets || this.data.streets.length === 0) {
			wx.showToast({
				title: '该区县下暂无街道',
				icon: 'none'
			});
			return;
		}
		const street = this.data.streets[this.data.streetIndex];
		if (!street) {
			wx.showToast({
				title: '请选择街道',
				icon: 'none'
			});
			return;
		}
		// 3. 验证自取点选择
		if (!this.data.pickupSites || this.data.pickupSites.length === 0) {
			wx.showToast({
			title: '该街道下暂无自取点',
			icon: 'none'
			});
			return;
		}
		const pickupSite = this.data.pickupSites[this.data.siteIndex];
		if (!pickupSite) {
			wx.showToast({
				title: '请选择自取点',
				icon: 'none'
			});
			return;
		}
		const { name, mobile } = this.data.newPicker;
		if (!name) {
			wx.showToast({
				title: '请填写取件人',
				icon: 'none'
			});
			this.setData({
				focusOnName: true,
				focusOnMobile: false   // 确保只聚焦一个
			});
			return;
		}
		if (!mobile || mobile.trim() === '') {
			wx.showToast({
				title: '请填写手机号',
				icon: 'none'
			});
			this.setData({
				focusOnName: false,
				focusOnMobile: true
			});
			return;
		}
		if (!app.isMobile(mobile)) {
			wx.showToast({
				title: '手机号格式不正确',
				icon: 'none'
			});
			return;
		}
				
		const newPicker = {
			name: name,
			mobile: mobile,
			user_id: app.globalData.user_id,
			pickup_site_id: this.data.siteId
		};

		wx.request({
			url: 'https://www.chtuan.com/api/addPicker.php',
			method: 'POST',
			data: newPicker,
			success: (res) => {
				if (res.data.code === 200) {
					// 添加成功
					wx.showToast({ title: '添加成功', icon: 'success' });
					this.getDefaultPicker();
					this.setData({
					//	pickerList: this.data.pickerList,
						showAddPicker: false,
						newPicker: { name: '', mobile: '',pickup_site_id:'' }
					});
				} else {
					wx.showToast({ title: res.data.message || '添加失败', icon: 'none' });
				}
			},
			fail: (err) => {
				wx.showToast({ title: '网络错误', icon: 'none' });
			}
		});
	},
	showEditPickerTip(){
		wx.showToast({
			title: "省/市/区和自取点不可修改",
			icon: 'none',
			duration: 3000
		});
		return
	},
	// 提交修改取件人表单
	submitEditPicker: function(e) {
		const { name, mobile } = this.data.currentPicker;
		
		if (!name) {
			wx.showToast({
				title: '请填写取件人',
				icon: 'none'
			});
			return;
		}
		if (!mobile || mobile.trim() === '') {
			wx.showToast({
				title: '请填写手机号',
				icon: 'none'
			});
			return;
		}
		if (!app.isMobile(mobile)) {
			wx.showToast({
				title: '手机号格式不正确',
				icon: 'none'
			});
			return;
		}
		const newPicker = {
			name: name,
			mobile: mobile,
			user_id: app.globalData.user_id,
			shipAddId: this.data.currentPicker.add_id
		};
		console.log(newPicker);
		wx.request({
			url: 'https://www.chtuan.com/api/editPicker.php',
			method: 'POST',
			data: newPicker,
			success: (res) => {
				if (res.data.code === 200) {
					// 添加成功
					wx.showToast({ title: '修改成功', icon: 'success' });
					this.getDefaultPicker();
					this.setData({
					//	pickerList: this.data.pickerList,
						showEditPicker: false,
						newPicker: { name: '', mobile: '',pickup_site_id:'' }
					});
				} else {
					wx.showToast({ title: res.data.message || '修改失败', icon: 'none' });
				}
			},
			fail: (err) => {
				wx.showToast({ title: '网络错误', icon: 'none' });
			}
		});
	},

	// 选择取件人
	selectPicker: function(e) {
		const add_id = e.currentTarget.dataset.id;
		const picker = this.data.pickerList.find(item => item.add_id === add_id);
		if (picker) {
			this.setData({
				currentPicker: picker
			});
		}
	},

	// 确认切换取件人
	confirmSwitchPicker: function() {
		const currentPicker = this.data.currentPicker;
		this.setData({
			showSwitchPicker: false
		});
	},
	// 减少商品数量
	decreaseQuantity: function(e) {
        const that = this;
		const productId = e.currentTarget.dataset.productid;
        // 先更新数据库，成功后再更新本地数据
        this.updateCartInDatabase(productId, -1).then((res) => {
            if (res.success) {
                // 数据库更新成功，再更新本地数量
                const cartItems = this.data.cartItems.map(item => {
                    if (item.productId == productId) {
                        const newCount = item.quantity - 1;
                        return {
                            ...item,
                            quantity: newCount >= 0 ? newCount : 0
                        };
                    }
                    return item;
                }).filter(item => item.quantity > 0);
                
                this.setData({
                    cartItems: cartItems
                });
                // 更新购物车总数
                app.updateCartTotalCount();
				this.calculateTotal();
            } else {
                // API返回失败，显示错误信息
                console.error('减少数量失败:', res.message);
                // 可以添加用户提示，例如：
                wx.showToast({
                    title: res.message || '减少数量失败',
                    icon: 'none',
                    duration: 2000
                });
            }
        }).catch(err => {
            console.error('网络错误:', err);
            // 网络错误提示
            wx.showToast({
                title: '网络错误，请重试',
                icon: 'none',
                duration: 2000
            });
        });
    },

	// 增加商品数量
	increaseQuantity: function(e) {
        const productId = e.currentTarget.dataset.productid;
        const that = this;
        
        // 先更新数据库，成功后再更新本地数据
        this.updateCartInDatabase(productId, 1).then((res) => {
            if (res.success) {
                // 数据库更新成功，再更新本地数量
                const cartItems = this.data.cartItems.map(item => {
                    if (item.productId === productId) {
                        return {
                            ...item,
                            quantity: item.quantity + 1
                        };
                    }
                    return item;
                });
                
                this.setData({
                    cartItems: cartItems
                });
                // 更新购物车总数
                app.updateCartTotalCount();
				this.calculateTotal();
            } else {
                // 可以添加用户提示，例如：
                wx.showToast({
                    title: res.data.message,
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
	// 更新购物车到数据库
    updateCartInDatabase: function(productId, changeCount) {
        const that = this;
        const user_id = app.globalData.user_id;
		console.log('=== 更新购物车调试 ===');
		console.log('用户ID:', user_id);
		console.log('商品ID:', productId);
		console.log('变化数量:', changeCount);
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
                    change_count: changeCount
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
	// 切换商品选中状态
	toggleItemCheck: function(e) {
		
		const id = e.currentTarget.dataset.id;
		console.log('当前商品id:', id);	
		const cartItems = this.data.cartItems.map(item => {
			if (item.id === id) {
				return {
					...item,
					//checked: checked
					checked: !item.checked
				};
			}
			return item;
		});
		
		this.setData({
			cartItems: cartItems
		});
		
		 // 检查是否需要更新全选状态
        this.updateAllCheckState();
        this.calculateTotal();
	},
	// 更新全选按钮状态
    updateAllCheckState: function() {
        const allChecked = this.data.cartItems.every(item => item.checked);
        this.setData({
            isAllChecked: allChecked
        });
    },
	// 切换全选
	
	toggleAllCheck: function(e) {
		//const isAllChecked = e.detail.value.includes("selectAll");
		const isAllChecked = !this.data.isAllChecked;
		console.log('全选状态为:', isAllChecked);
		const cartItems = this.data.cartItems.map(item => {
			return {
				...item,
				checked: isAllChecked
			};
		});
		
		this.setData({
			cartItems: cartItems,
			isAllChecked: isAllChecked
		});
		
		this.calculateTotal();
	},

	// 计算总金额和选中数量
	calculateTotal: function() {
		let total = 0;
		let count = 0;
		let allChecked = true;
		let hasItems = this.data.cartItems.length > 0;
		
		this.data.cartItems.forEach(item => {
			if (item.checked) {
				total += item.price * item.quantity;
				count += item.quantity;
			} else {
				allChecked = false;
			}
		});
		
		this.setData({
			totalAmount: total.toFixed(2),
			checkedCount: count,
			isAllChecked: hasItems ? allChecked : false
		});
		
		console.log('计算总金额:', {
			totalAmount: total.toFixed(2),
			checkedCount: count,
			isAllChecked: hasItems ? allChecked : false
		});
	},
	
	// 处理支付
	handlePay: function() {
		if (this.data.checkedCount === 0) {
            wx.showToast({
                title: '请选择要支付的商品',
                icon: 'none'
            });
            return;
        }
        
        // 检查是否选择了取件人
        if (!this.data.currentPicker || !this.data.currentPicker.name || this.data.currentPicker.name === '请添加取件人') {
            wx.showToast({
                title: '请先添加取件人信息',
                icon: 'none'
            });
            return;
        }
        // 验证配送范围
		if (!this.validateDeliveryArea()) {
			return;
		}
        // 获取选中的商品
        const selectedItems = this.data.cartItems.filter(item => item.checked);
        
        // 在实际应用中，这里应该跳转到支付页面
        wx.navigateTo({
            url: `/pages/order/confirm?items=${JSON.stringify(selectedItems)}&picker=${JSON.stringify(this.data.currentPicker)}`
        });
	},
	// 新增：验证配送范围函数
	validateDeliveryArea: function() {
		const selectedItems = this.data.cartItems.filter(item => item.checked);
		
		// 如果没有选中商品，直接返回true
		if (selectedItems.length === 0) {
			return true;
		}
		
		// 获取当前取件人的区县代码
		const currentDistrictCode = this.data.currentPicker['A_code'];
		
		// 如果没有区县代码，无法验证配送范围
		if (!currentDistrictCode) {
			wx.showToast({
				title: '收货地址信息不完整，请重新选择取件人',
				icon: 'none'
			});
			return false;
		}
		
		// 检查每个选中商品的配送范围
		const unsupportedItems = [];
		
		for (let item of selectedItems) {
			if (!this.isInDeliveryArea(item.depot, currentDistrictCode)) {
				unsupportedItems.push({
					name: item.name,
					depot: item.depot
				});
			}
		}
		
		// 如果有不支持配送的商品，提示用户
		if (unsupportedItems.length > 0) {
			const itemNames = unsupportedItems.map(item => item.name).slice(0, 3).join('、');
			const moreText = unsupportedItems.length > 3 ? `等${unsupportedItems.length}个商品` : '';
			
			wx.showModal({
				title: '配送范围限制',
				content: `商品"${itemNames}${moreText}"无法配送到您选择的地区，请选择其他商品或修改收货地址`,
				showCancel: false,
				confirmText: '知道了'
			});
			return false;
		}
		
		return true;
	},

	// 新增：检查地址是否在配送范围内
	isInDeliveryArea: function(depot, districtCode) {
		if (!depot || !districtCode) {
			return false;
		}
		
		// 如果depot为空，默认不支持配送
		if (depot.trim() === '') {
			return false;
		}
		
		// 将depot字符串按逗号分割成数组
		const depotAreas = depot.split(',').map(area => area.trim());
		
		// 检查当前区县代码是否在配送范围内
		return depotAreas.includes(districtCode);
	},
	// 通过编码查询
	loadStreetByCode: function(districtCode) {
		this.setData({ 
			streets: [], 
			streetIndex: 0
		});
		wx.request({
			url: 'https://www.chtuan.com/api/get_streets_byCode.php',
			method: 'POST',
			data: { districtCode: districtCode },
			success: (res) => {
				this.setData({ 
					streets: res.data.streets,
					streetIndex: 0
				});
			}
		});
	},
	loadPickupSite: function(streetId) {
		this.setData({ 
			pickupSites: [],
			siteIndex: 0,
			siteId: ''
		});
		wx.request({
			url: 'https://www.chtuan.com/api/get_pickup_sites.php',
			method: 'POST',
			data: { streetId: streetId },
			success: (res) => {
				const pickupSites = res.data.pickupSites || [];
				const firstSite = pickupSites.length > 0 ? pickupSites[0] : null;
				this.setData({ 
					pickupSites: pickupSites,
					siteIndex: 0,
					siteId: firstSite ? firstSite.id : ''
				});
			}
		})
	},
	loadCartData: function() {
		wx.request({
			url: 'https://www.chtuan.com/api/get_cart_list.php',
			method: 'GET',
			data: {
				user_id: app.globalData.user_id
			},
			header: {
				'Content-Type': 'application/json'
			},
			success: (res) => {
				if (res.data.code === 200) {
					
					
					// 成功获取数据
					const cartItems = (res.data.data || []).map(item => {
						 
						return {
							id: item.id,
							checked: true, 
							image: item.image,
							name: item.name,  
							endTime: item.endTime, 
							spec: item.spec,   
							price: item.price, 
							quantity: item.quantity ,
							productId: item.productId,
							depot:item.depot
						};
					});
					
					this.setData({
						cartItems: cartItems
					}, () => {
						// 计算总金额和选中数量
						this.calculateTotal();
						wx.stopPullDownRefresh();
					});
				} else {
					wx.showToast({
						title: res.data.msg,
						icon: 'none'
					});
				}
				
			},
			fail: (error) => {
				console.log('请求购物车数据失败:', error);
				wx.showToast({
					title: res.data.msg,
					icon: 'none'
				});
			},
			complete: () => {
				this.setData({
					isLoading: false
				});
			}
		});
	},

});