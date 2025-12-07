// index.js
const app = getApp();
Page({
    data: {
        searchTypes: ['搜商品', '搜店铺'], 
        searchTypeIndex: 0,     
        searchKeyword: '' ,
        menuItems: [],
        showFullMenu: false,
        activeMenuId: null,
        activeSubMenuId: 0,
        subMenuItems:[],
        isFullSubMenu: false,
        menuScrollLeft:0,
        subMenuScrollIntoView: '',
        currentCity: '获取中...',
        isSettingCity: false,
        showCitySelector: false,
        citySelectorAnimating: false,
        locationCity: '',
        // 三级联动数据 - 使用 picker 索引方式
        provinces: [],           // 省份列表
        cities: [],              // 城市列表
        districts: [],           // 区县列表
        provinceIndex: 0,        // 选中的省份索引
        cityIndex: 0,            // 选中的城市索引
        districtIndex: 0,        // 选中的区县索引
        selectedProvinceCode: '', // 选中的省份代码
        selectedCityCode: '',     // 选中的城市代码
        selectedDistrictCode: '', // 选中的区县代码
        selectedProvinceName: '', // 选中的省份名称
        selectedCityName: '',     // 选中的城市名称
        selectedDistrictName: '',// 选中的区县名称
        loading: true, // 加载状态
        _isPageActive: false,
        commodityList: [],
        countdown2: 9,
        pulseClass: ''
    },
    onLoad: function(options) { 
        this._isPageActive = true;
        wx.showShareMenu({
            withShareTicket: true,
            menus: ['shareAppMessage']
        })
    },
    onShow: function() {
        app.globalData.loginPromise.then(() => {
            // 登录完成后执行依赖登录结果的函数
            this.setUserInfo();
            this.handleCityDisplay().then(() => {
                // 城市信息准备好后获取菜单数据
                this.fetchMenuData();
            });
            // 更新购物车总数
            app.updateCartTotalCount();
        }).catch((err) => {
            console.error('登录失败', err);
        });
        this._isPageActive = true;
        // 检查用户信息是否更新
        this.setUserInfo();
        if (!this.countdownTimer && !this.loopTimer) {
            this.startCountdownTimers();
        }
    },
    onUnload: function() {
        this._isPageActive = false;
        app.clearPageTimers(this);
    },
    onHide: function() {
        this._isPageActive = false;
        app.clearPageTimers(this);
    },
    startCountdownTimers: function() {
        // 启动商品列表倒计时
        app.startCommodityListCountdown(this);
        // 启动循环倒计时
        app.startLoopCountdown(this);
    },
    // 更新计时器2
    updateCountdown2: function() {
        if (!this._isPageActive) return;
        
        const result = app.updateCountdown2(this.data.countdown2);
        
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
    },
    
    onShareProduct: function(e) {
        const item = e.currentTarget.dataset.item;
        this.shareItem = item;
    },
    // 用户点击右上角分享
    onShareAppMessage: function() {
        let item = this.shareItem;
        const openid = app.globalData.openid;
        if (item) {
            return {
                title: '仅' + item.price +'元 | ' + item.showTitle +' 👉快来一起团！', 
                path: `/pages/product/product?id=${item.id}&shareOpenId=${openid}`,
                imageUrl: 'https://www.chtuan.com/includes/' + item.img + '_0.png' // 分享的图片
            };
        } else {
            // 如果没有获取到，默认的分享内容
            return {
                title: '全城团：更多商品等您浏览',
                path: '/pages/index/index',
                imageUrl: '默认图片路径'
            };
        }
    },   
    
    // 设置用户信息
    setUserInfo() {
        const openid = app.globalData.openid || wx.getStorageSync('openid');
        const unionid = app.globalData.unionid || wx.getStorageSync('unionid');
        const user_id = app.globalData.user_id || wx.getStorageSync('user_id');
        const usr_areaCode = app.globalData.usr_areaCode || wx.getStorageSync('usr_areaCode');
        this.setData({
            openid: openid || '',
            unionid: unionid || '',
            user_id: user_id || '',
            usr_areaCode: usr_areaCode || ''
        });
        return Promise.resolve();
    },
    // 处理城市显示逻辑
    handleCityDisplay() {
        const { usr_areaCode, user_id } = this.data;
        return new Promise((resolve, reject) => {
            if (!usr_areaCode) {
                    // 如果 usr_areaCode 为空，进行定位并设置城市
                    this.autoSetCityByLocation().then(() => {
                        resolve();
                    }).catch(err => {
                        resolve();
                    });
            } else {
                this.getCityNameByCode(usr_areaCode).then((cityName) => {
                        this.setData({
                            locationCity: cityName,
                            currentCity: cityName
                        });
                        resolve();
                    }).catch(err => {
                        console.error('获取城市名称失败:', err);
                        this.setData({
                            currentCity: '未知城市',
                            locationCity: '未知城市'
                        });
                        resolve();
                    });
            }
        });
    },
   // 自动通过定位设置城市
    autoSetCityByLocation() {
        if (this.data.isSettingCity) return Promise.resolve();
       
        this.setData({ isSettingCity: true });

        return this.checkLocationPermission().then(hasPermission => {
            if (!hasPermission) {
                // 没有位置权限或用户拒绝授权，直接显示城市选择器
                wx.showToast({
                    title: '无位置权限，请手动选择城市',
                    icon: 'none',
                    duration: 2000
                });
                this.showCitySelector();
                return Promise.resolve();
            } else {
            
                return this.getUserLocation().then(location => {
                    return this.reverseGeocode(location.latitude, location.longitude);
                }).then(cityInfo => {
                    return this.updateCityAndDisplay(cityInfo);
                }).then(() => {
                    // 定位成功并更新城市后，隐藏城市选择器
                    this.hideCitySelector();
                });
            }
        }).catch(error => {
            console.error('自动设置城市失败:', error);
            this.showCitySelector();
        }).finally(() => {
           this.setData({ isSettingCity: false });
        });
   },
    // 检查位置权限
    checkLocationPermission() {
        return new Promise((resolve, reject) => {
            wx.getSetting({
                success: (res) => {
                    if (res.authSetting['scope.userLocation'] === undefined) {
                        // 未询问过授权，请求授权
                        this.requestLocationAuth().then(() => {
                            resolve(true);
                        }).catch(() => {
                            resolve(false);
                        });
                    } else if (res.authSetting['scope.userLocation']) {
                        // 已授权
                        resolve(true);
                    } else {
                        // 已拒绝授权
                        resolve(false);
                    }
                },
                fail: (err) => {
                    reject(err);
                }
            });
        });
    },
    // 请求位置授权
    requestLocationAuth() {
        return new Promise((resolve, reject) => {
            wx.authorize({
                scope: 'scope.userLocation',
                success: () => {
                    resolve();
                },
                fail: (err) => {
                    reject(err);
                }
            });
        });
    },
    // 获取用户位置
    getUserLocation() {
        return new Promise((resolve, reject) => {
            wx.getLocation({
                type: 'gcj02',
                success: (res) => {
                    const location = {
                        latitude: res.latitude,
                        longitude: res.longitude
                    };
                    resolve(location);
                },
                fail: (err) => {
                    reject(err);
                }
            });
        });
    },
    
    // 使用腾讯地图API的逆地理编码
    reverseGeocode(latitude, longitude) {
        return new Promise((resolve, reject) => {
            // 您的腾讯地图KEY
            const mapKey = 'AR4BZ-YNKKL-Y7IPS-EN2XX-SOA2F-GAB5P';
            
            wx.request({
                url: `https://apis.map.qq.com/ws/geocoder/v1/`,
                method: 'GET',
                data: {
                    location: `${latitude},${longitude}`,
                    key: mapKey,
                    get_poi: 0 // 不返回周边POI信息
                },
                success: (res) => {
                    if (res.data && res.data.status === 0) {
                        const address = res.data.result;
                        const cityInfo = {
                            province: address.ad_info.province,
                            city: address.ad_info.city,
                            district: address.ad_info.district,
                            cityCode: address.ad_info.adcode
                        };
                        resolve(cityInfo);
                    } else {
                        reject(new Error(res.data.message || '获取城市信息失败'));
                    }
                },
                fail: (err) => {
                    reject(err);
                }
            });
        });
    },
    // 更新城市并显示
    updateCityAndDisplay(cityInfo) {
        try {
            const userId = this.data.user_id;
            const cityCode = cityInfo.cityCode || cityInfo.code;
            const cityName = cityInfo.district || cityInfo.city || cityInfo.province;
            
            if (!userId) {
                console.error('没有用户ID，无法更新城市');
                return Promise.resolve();
            }
            
            // 更新数据库
            this.updateUserCity(userId, cityCode).then(() => {
                    // 更新本地数据
                    this.setData({
                        usr_areaCode: cityCode,
                        currentCity: cityName,
                        locationCity: cityName
                    });
            
                // 更新全局数据和本地存储
                app.globalData.usr_areaCode = cityCode;
                wx.setStorageSync('usr_areaCode', cityCode);
                return Promise.resolve();
            });
            wx.showToast({
                title: `已切换到${cityName}`,
                icon: 'success',
                duration: 2000
            });
            const currentMenuId = this.data.activeMenuId;
            const currentSubMenuId = this.data.activeSubMenuId;
            if (currentMenuId) {
                this.fetchCommodityData(currentMenuId, currentSubMenuId, cityCode);
            }
            
            return Promise.resolve();
        } catch (error) {
            console.error('更新城市失败:', error);
            return Promise.resolve();
        }
    },
    // 根据城市代码获取城市名称
    getCityNameByCode: function(cityCode) {
        return new Promise((resolve, reject) => {
            wx.request({
                url: 'https://www.chtuan.com/api/get_city_name.php',
                method: 'POST',
                data: {
                    city_code: cityCode
                },
                success: (res) => {
                    if (res.data && res.data.success) {
                        resolve(res.data.city_name);
                    } else {
                        reject(new Error(res.data.message || '获取城市名称失败'));
                    }
                },
                fail: (err) => {
                    reject(err);
                }
            });
        });
    },
    
    // 更新用户城市
    updateUserCity(userId, cityCode) {
        if (!userId) {
            return Promise.reject(new Error('用户信息不完整，请重新登录'));
        }
        return new Promise((resolve, reject) => {
            wx.request({
                url: 'https://www.chtuan.com/api/update_city.php',
                method: 'POST',
                data: {
                    user_id: userId,
                    city_code: cityCode
                },
                success: (res) => {
                    if (res.data && res.data.success) {
                        resolve();
                    } else {
                        reject(new Error(res.data.message || '更新失败'));
                    }
                },
                fail: (err) => {
                    reject(err);
                }
            });
        });
    },
    //搜索类型切换
    onSearchTypeChange: function(e) {
        this.setData({
            searchTypeIndex: e.detail.value
        });
    },
    onSearchInput: function(e) {
        this.setData({
            searchKeyword: e.detail.value
        });
    },
    clearSearch:function(e){
        this.setData({
            searchKeyword:''
        });
    },
    onSearch(){
        const that=this;
        const usr_areaCode = app.globalData.usr_areaCode;
        const searchType = this.data.searchTypeIndex; // 0表示搜商品，1表示搜店铺
        const keyWord = this.data.searchKeyword;
        if (!keyWord.trim()) {
            wx.showToast({
                title: '请输入搜索关键词',
                icon: 'none'
            });
            return;
        }
        this.setData({
            activeMenuId: null,      // 清除主菜单选中
            activeSubMenuId: 0,      // 清除二级菜单选中
            subMenuItems: [],        // 清空二级菜单列表
            commodityList: [],       // 清空商品列表
            loading: true            // 显示加载中
        });
        wx.request({
            url: 'https://www.chtuan.com/api/search.php',
            method: 'POST',
            data: {
                type: searchType,
                keyWord: keyWord,
                usr_areaCode: usr_areaCode
            },
            success: function(res) {
               
                if (res.data && res.data.code === 200) {
                    // 添加count字段并计算倒计时
                    const commodityList = res.data.data.map(item => {
                        return {
                            ...item,
                            image: item.img, 
                            name: item.showTitle,  
                            spec: item.commoditySpec,   
                            seckillEndTime: item.everyEndTime,
                            thisSaled: item.thisSaled,
                            groupNum: item.toSendAmount,
                            deliveryTime:item.arrivDay,
                            totalSales:item.totalSaled,
                            price: item.price,
                            count: 0,
                            countdown: app.calculateCountdown(item.everyEndTime)
                        };
                    });
                    
                    that.setData({
                        commodityList: commodityList,
                        loading: false
                    });
                } else {
                    wx.showToast({
                        title: '获取商品数据失败',
                        icon: 'none'
                    });
                    that.setData({
                        commodityList: [],
                        loading: false
                    });
                }
            }
        })
    },
    fetchMenuData: function() {
        const that = this;
                    
        wx.request({
            url: 'https://www.chtuan.com/api/menu.php',
            method: 'GET',
            success: function(res) {          
                if (res.data && res.data.code === 200 && Array.isArray(res.data.data) && res.data.data.length > 0) {
                    const menuItems = res.data.data;
                    const firstMenuId = menuItems[0].id;
                    that.setData({
                        menuItems: menuItems,
                        activeMenuId: firstMenuId,
                    //    menuImage: menuItems[0].image
                    });
                    // 获取子菜单数据
                    that.fetchSubMenuData(firstMenuId);
                } else {
                    console.error('菜单数据格式错误:', res.data);
                    that.setData({
                        menuItems: [],
                        isLoading: false
                    });
                    
                    wx.showToast({
                        title: '菜单数据加载失败',
                        icon: 'none'
                    });
                }
            },
            fail: function(err) {
                console.error('菜单请求失败:', err);
                that.setData({ 
                    menuItems: [],
                    isLoading: false
                });
                wx.showToast({
                    title: '网络错误',
                    icon: 'none'
                });
            }
        });
    },
    onMenuIconTap: function() {
        this.showMenuAnimation();
    },
    onMenuTap: function(e) {
        const menuId = e.currentTarget.dataset.id;
        this.setData({
            activeMenuId: menuId,
            subMenuItems: [], // 清空二级菜单，等待重新加载
            activeSubMenuId: 0,
            commodityList: [] // 清空商品列表，等待重新加载
        });
        // 获取点击的主菜单对应的二级菜单
        this.fetchSubMenuData(menuId);
        this.ensureMenuItemVisible(menuId);
    },
    onFullMenuTap: function(e) {
        const menuId = e.currentTarget.dataset.id;
        this.setData({
            activeMenuId: menuId,
            subMenuItems: [] ,
            showFullMenu: false,
            activeSubMenuId: 0,
            commodityList: []
        });
        this.fetchSubMenuData(menuId);
        this.ensureMenuItemVisible(menuId);
    },
    // 确保菜单项在可视区域内
    ensureMenuItemVisible: function(menuId) {
        const query = wx.createSelectorQuery();
        query.select('#menu-scroll').boundingClientRect();
        query.select('#menu-item-' + menuId).boundingClientRect();
        
        query.exec((res) => {
            if (res[0] && res[1]) {
                const scrollView = res[0]; 
                const menuItem = res[1]; 
                
                const itemLeftInScrollView = menuItem.left - scrollView.left;
                const itemRightInScrollView = menuItem.right - scrollView.left;
                
                const isFullyVisible = itemLeftInScrollView >= 0 && itemRightInScrollView <= scrollView.width;
                
                if (isFullyVisible) {
                    return;
                }
                
                let targetScrollLeft = this.data.menuScrollLeft;
                
                if (itemLeftInScrollView < 0) {
                    targetScrollLeft = this.data.menuScrollLeft + itemLeftInScrollView - 10; 
                } else if (itemRightInScrollView > scrollView.width) {
                    targetScrollLeft = this.data.menuScrollLeft + (itemRightInScrollView - scrollView.width) + 10; // 加上10rpx的边距
                }
                targetScrollLeft = Math.max(0, targetScrollLeft);
                this.setData({
                    menuScrollLeft: targetScrollLeft
                });
            }
        });
    },
    onSubMenuTap: function(e) {
        const subMenuId = e.currentTarget.dataset.id;
        const currentMenuId = this.data.activeMenuId;
        const usr_areaCode = app.globalData.usr_areaCode
        this.setData({
            activeSubMenuId: subMenuId,
            isFullSubMenu: false
        });
        // 根据当前选中的主菜单和二级菜单获取商品
        this.fetchCommodityData(currentMenuId, subMenuId,usr_areaCode);
        this.ensureSubMenuItemVisible(subMenuId);
    },
    ensureSubMenuItemVisible: function(subMenuId) {
        // 设置要滚动到的菜单项id
        this.setData({
            subMenuScrollIntoView: 'submenu-scroll-item-' + subMenuId
        });

        // 滚动完成后重置，以便下次可以再次触发
        setTimeout(() => {
            this.setData({
                subMenuScrollIntoView: ''
            });
        }, 500); // 延迟时间需要大于滚动动画时间
    },
    onFullSubMenuTap:function(e) {
    //   const subid = e.currentTarget.dataset.id;
        this.setData({
            isFullSubMenu: true
        });
    },
    offFullSubMenuTap:function(e) {
        this.setData({
            isFullSubMenu: false
        });
        // 收起后确保当前激活的菜单项可见
        setTimeout(() => {
            this.ensureSubMenuItemVisible(this.data.activeSubMenuId);
        }, 100);
    },
    // 获取二级菜单数据
    fetchSubMenuData: function(menuId) {
        const that = this;
        wx.request({
            url: 'https://www.chtuan.com/api/subMenu.php',
            data: {
                menu_id: menuId
            },
            method: 'GET',
            success: function(res) {
                let defaultSubMenuId = 0;
                if (res.data && res.data.code === 200 && Array.isArray(res.data.data) && res.data.data.length > 0) {
                //保留以后调试    submenuid = res.data.data[0].id;
                    
                    that.setData({
                        subMenuItems: res.data.data,
                        activeSubMenuId: defaultSubMenuId
                    });
                } else {
                    // 如果没有子菜单，使用默认值
                    that.setData({
                        subMenuItems: [],
                        activeSubMenuId: defaultSubMenuId
                    });
                }
                
                // 获取商品数据
                that.fetchCommodityData(menuId, defaultSubMenuId, app.globalData.usr_areaCode);
            },
            fail: function(err) {
                console.error('子菜单请求失败:', err);
                
                // 即使子菜单请求失败，也尝试获取商品数据
                that.setData({
                    subMenuItems: [],
                    activeSubMenuId: 0
                });
                
                that.fetchCommodityData(menuId, 0, app.globalData.usr_areaCode);
            }
        });
    },
    // 显示菜单动画
    showMenuAnimation: function() {
        // 先确保元素显示
        this.setData({
            showFullMenu: true,
            menuAnimating: true
        });
    },
    // 隐藏菜单动画
    hideFullMenu: function() {
        this.setData({
            menuAnimating: false
        });
        setTimeout(() => {
            this.setData({
                showFullMenu: false
            });
        }, 400); 
    },
    //显示城市选择器
    showCitySelector: function() {
        this.setData({
            showCitySelector: true,
            citySelectorAnimating: true
        });
        
        // 初始化三级联动数据
        this.fetchProvinces();
    },

    // 隐藏城市选择器
    hideCitySelector: function() {
        this.setData({
            citySelectorAnimating: false
        });
        setTimeout(() => {
            this.setData({
                showCitySelector: false,
                // 重置选择状态
                cities: [],
                districts: [],
                provinceIndex: 0,
                cityIndex: 0,
                districtIndex: 0,
                selectedProvinceCode: '',
                selectedCityCode: '',
                selectedDistrictCode: '',
                selectedProvinceName: '',
                selectedCityName: '',
                selectedDistrictName: ''
            });
        }, 300);
    },
    // 获取省份列表
    fetchProvinces: function() {
        const that = this;
        
        wx.request({
            url: 'https://www.chtuan.com/api/get_provinces.php',
            method: 'GET',
            success: function(res) {
                if (res.data && res.data.success) {
                    that.setData({
                        provinces: res.data.data
                    });
                } else {
                    console.error('获取省份列表失败:', res.data);
                    wx.showToast({
                        title: '获取省份列表失败',
                        icon: 'none'
                    });
                }
            },
            fail: function(err) {
                console.error('请求省份列表失败:', err);
                wx.showToast({
                    title: '网络错误',
                    icon: 'none'
                });
            }
        });
    },

    // 省份选择变化
    onProvinceChange: function(e) {
        const index = e.detail.value;
        const province = this.data.provinces[index];
        const that = this;
        
        this.setData({
            provinceIndex: index,
            selectedProvinceCode: province.code,
            selectedProvinceName: province.name,
            selectedCityCode: '',
            selectedCityName: '',
            selectedDistrictCode: '',
            selectedDistrictName: '',
            cityIndex: 0,
            districtIndex: 0,
            cities: [],
            districts: []
        });
       
        wx.request({
            url: 'https://www.chtuan.com/api/get_cities_by_province.php',
            method: 'GET',
            data: {
                province_code: province.code
            },
            success: function(res) {
                if (res.data && res.data.success) {
                    that.setData({
                        cities: res.data.data
                    }, () => {
                    });
                } else {
                    wx.showToast({
                        title: '获取城市列表失败',
                        icon: 'none'
                    });
                }
            },
            fail: function(err) {
                wx.showToast({
                    title: '网络错误',
                    icon: 'none'
                });
            }
        });
    },    
        // 城市选择变化
    onCityChange: function(e) {
        const index = e.detail.value;
        const city = this.data.cities[index];
        const that = this;
        
        this.setData({
            cityIndex: index,
            selectedCityCode: city.code,
            selectedCityName: city.name,
            selectedDistrictCode: '',
            selectedDistrictName: '',
            districtIndex: 0,
            districts: []
        });
        
        // 获取该城市下的区县列表
        wx.request({
            url: 'https://www.chtuan.com/api/get_districts_by_city.php',
            method: 'GET',
            data: {
                city_code: city.code
            },
            success: function(res) {
                if (res.data && res.data.success) {
                    that.setData({
                        districts: res.data.data
                    });
                } else {
                    console.error('获取区县列表失败:', res.data);
                    // 如果该城市没有区县，直接选择该城市
                    that.setData({
                        selectedDistrictCode: city.code,
                        selectedDistrictName: city.name
                    });
                }
            },
            fail: function(err) {
                console.error('请求区县列表失败:', err);
            }
        });
    },

    // 区县选择变化
    onDistrictChange: function(e) {
        const index = e.detail.value;
        const district = this.data.districts[index];
        
        this.setData({
            districtIndex: index,
            selectedDistrictCode: district.code,
            selectedDistrictName: district.name
        });
    },
    
    // 确认城市选择
    confirmCitySelection: function() {
        const that = this;
        
        let selectedCode = this.data.selectedDistrictCode;
        let selectedName = this.data.selectedDistrictName;
        
        if (!selectedCode) {
            wx.showToast({
                title: '请选择完整的城市信息',
                icon: 'none'
            });
            return;
        }

        const cityInfo = {
            name: this.data.selectedDistrictName,
            code: selectedCode
        };

        // 更新用户关注城市
        this.updateUserCity(this.data.user_id, cityInfo.code)
            .then(() => {
                // 更新本地数据
                that.setData({
                    currentCity: cityInfo.name,
                    usr_areaCode: cityInfo.code
                });
                
                // 更新全局数据
                app.globalData.usr_areaCode = cityInfo.code;
                wx.setStorageSync('usr_areaCode', cityInfo.code);
                
                wx.showToast({
                    title: `已切换到${cityInfo.name}`,
                    icon: 'success'
                });
                
                // 隐藏城市选择器
                that.hideCitySelector();

                const currentMenuId = that.data.activeMenuId;
                const currentSubMenuId = that.data.activeSubMenuId;
                if (currentMenuId) {
                    that.fetchCommodityData(currentMenuId, currentSubMenuId, cityInfo.code);
                }
            })
            .catch(err => {
                console.error('切换城市失败:', err);
                wx.showToast({
                    title: '切换失败，请重试',
                    icon: 'none'
                });
            })
            .finally(() => {
               
            });
    },
    // 实际项目中的fetchCommodityData实现
    fetchCommodityData: function(menuid, submenuid, usr_areaCode) {
        const that = this;
        
        that.setData({
            loading: true
        });
        wx.request({
            url: 'https://www.chtuan.com/api/get_commodity.php',
            data: {
                menuid: menuid,
                submenuid: submenuid,
                usr_areaCode: usr_areaCode,
                user_id: app.globalData.user_id
            },
            method: 'GET',
            success: function(res) {
              
                if (res.data && res.data.code === 200) {
                    // 添加count字段并计算倒计时
                    const commodityList = res.data.data.map(item => {
                        return {
                            ...item,
                            image: item.img, 
                            name: item.showTitle,  
                            spec: item.commoditySpec,   
                            seckillEndTime: item.everyEndTime,
                            thisSaled: item.thisSaled,
                            groupNum: item.toSendAmount,
                            deliveryTime:item.arrivDay,
                            totalSales:item.totalSaled,
                            price: item.price,
                            count: item.count ? item.count : 0,
                            countdown: app.calculateCountdown(item.everyEndTime)
                        };
                    });
                    
                    that.setData({
                        commodityList: commodityList,
                        loading: false
                    });
                } else {
                    wx.showToast({
                        title: '获取商品数据失败',
                        icon: 'none'
                    });
                    that.setData({
                        commodityList: [],
                        loading: false
                    });
                }
            },
            fail: function() {
               
                wx.showToast({
                    title: '网络错误',
                    icon: 'none'
                });
                that.setData({
                    commodityList: [],
                    loading: false
                });
            }
        });
    },
       
    // 添加到购物车
    addToCart: function(e) {
        const id = e.currentTarget.dataset.id;
        const that = this;
        const commodityList = this.data.commodityList.map(item => {
            if (item.id === id) {
                return {
                    ...item,
                    count: 1
                };
            }
            return item;
        });
        
        this.setData({
            commodityList: commodityList
        });
        
        // 更新数据库
        app.updateCartInDatabase(id, 1, 0).then(() => {
            // 更新购物车总数
            app.updateCartTotalCount();
            wx.showToast({
                title: '已加入购物车',
                icon: 'success'
            });
        }).catch(err => {
            console.error('添加到购物车失败:', err);
            wx.showToast({
                title: '添加失败，请重试',
                icon: 'none'
            });
        });
    },
    // 减少数量
    decreaseQuantity: function(e) {
        const id = e.currentTarget.dataset.id;
        const that = this;
        
        // 先更新数据库，成功后再更新本地数据
        app.updateCartInDatabase(id, -1, 0).then((res) => {
            if (res.success) {
                // 数据库更新成功，再更新本地数量
                const commodityList = this.data.commodityList.map(item => {
                    if (item.id === id) {
                        const newCount = item.count - 1;
                        return {
                            ...item,
                            count: newCount >= 0 ? newCount : 0
                        };
                    }
                    return item;
                });
                
                this.setData({
                    commodityList: commodityList
                });
                // 更新购物车总数
                app.updateCartTotalCount();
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
    // 增加数量
    increaseQuantity: function(e) {
        const id = e.currentTarget.dataset.id;
        const that = this;
        
        // 先更新数据库，成功后再更新本地数据
        app.updateCartInDatabase(id, 1, 0).then((res) => {
            if (res.success) {
                // 数据库更新成功，再更新本地数量
                const commodityList = this.data.commodityList.map(item => {
                    if (item.id === id) {
                        return {
                            ...item,
                            count: item.count + 1
                        };
                    }
                    return item;
                });
                
                this.setData({
                    commodityList: commodityList
                });
                // 更新购物车总数
                app.updateCartTotalCount();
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
    
    onProductTap: function(e) {
        const productId = e.currentTarget.dataset.id;
        wx.navigateTo({
            url: `/pages/product/product?id=${productId}`
        });
    },
  
})
