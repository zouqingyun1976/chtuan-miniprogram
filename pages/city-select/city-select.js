// city-select.js
Page({
  data: {
    provinces: [],
    cities: [],
    districts: [],
    provinceIndex: 0,
    cityIndex: 0,
    districtIndex: 0,
    selectedProvince: '',
    selectedCity: '',
    selectedDistrict: '',
    selectedCityCode: ''
  },

  onLoad() {
    this.loadProvinces();
  },

  // 加载省份数据
  loadProvinces() {
    wx.showLoading({
      title: '加载中...',
    });
    
    wx.request({
      url: 'https://你的域名/get_regions.php',
      method: 'POST',
      data: {
        type: 'province'
      },
      success: (res) => {
        wx.hideLoading();
        if (res.data.success) {
          this.setData({
            provinces: res.data.regions,
            provinceIndex: 0
          });
          // 默认加载第一个省份的城市
          this.loadCities(res.data.regions[0].code);
        }
      }
    });
  },

  // 省份改变
  onProvinceChange(e) {
    const index = e.detail.value;
    const province = this.data.provinces[index];
    
    this.setData({
      provinceIndex: index,
      selectedProvince: province.name,
      cities: [],
      districts: [],
      cityIndex: 0,
      districtIndex: 0,
      selectedCity: '',
      selectedDistrict: '',
      selectedCityCode: ''
    });
    
    this.loadCities(province.code);
  },

  // 加载城市数据
  loadCities(provinceCode) {
    wx.request({
      url: 'https://你的域名/get_regions.php',
      method: 'POST',
      data: {
        type: 'city',
        parent_code: provinceCode
      },
      success: (res) => {
        if (res.data.success) {
          this.setData({
            cities: res.data.regions,
            cityIndex: 0
          });
          // 默认加载第一个城市的区县
          if (res.data.regions.length > 0) {
            this.loadDistricts(res.data.regions[0].code);
          }
        }
      }
    });
  },

  // 城市改变
  onCityChange(e) {
    const index = e.detail.value;
    const city = this.data.cities[index];
    
    this.setData({
      cityIndex: index,
      selectedCity: city.name,
      districts: [],
      districtIndex: 0,
      selectedDistrict: '',
      selectedCityCode: ''
    });
    
    this.loadDistricts(city.code);
  },

  // 加载区县数据
  loadDistricts(cityCode) {
    wx.request({
      url: 'https://你的域名/get_regions.php',
      method: 'POST',
      data: {
        type: 'district',
        parent_code: cityCode
      },
      success: (res) => {
        if (res.data.success) {
          this.setData({
            districts: res.data.regions,
            districtIndex: 0
          });
        }
      }
    });
  },

  // 区县改变
  onDistrictChange(e) {
    const index = e.detail.value;
    const district = this.data.districts[index];
    
    this.setData({
      districtIndex: index,
      selectedDistrict: district.name,
      selectedCityCode: district.code
    });
  },

  // 确认选择
  onConfirm() {
    if (!this.data.selectedCityCode) {
      wx.showToast({
        title: '请选择完整的省市区',
        icon: 'none'
      });
      return;
    }

    const userId = wx.getStorageSync('user_id');
    
    wx.showLoading({
      title: '设置中...',
    });
    
    wx.request({
      url: 'https://你的域名/update_city.php',
      method: 'POST',
      data: {
        user_id: userId,
        city_code: this.data.selectedCityCode
      },
      success: (res) => {
        wx.hideLoading();
        if (res.data.success) {
          wx.showToast({
            title: '设置成功',
            icon: 'success',
            duration: 2000,
            complete: () => {
              setTimeout(() => {
                wx.navigateBack();
              }, 2000);
            }
          });
        } else {
          wx.showToast({
            title: '设置失败',
            icon: 'none'
          });
        }
      }
    });
  }
});