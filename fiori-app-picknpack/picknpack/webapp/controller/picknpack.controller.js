sap.ui.define([
	"com/9b/picknpack/controller/BaseController",
	"sap/ui/core/Fragment",
	"sap/ui/model/Filter",
	"sap/ui/model/FilterOperator",
	"com/9b/picknpack/model/models",
	"sap/ui/core/format/DateFormat"

], function (BaseController, Fragment, Filter, FilterOperator, model, DateFormat) {
	"use strict";

	return BaseController.extend("com.9b.picknpack.controller.picknpack", {
		formatter: model,

		/**
		 * Called when a controller is instantiated and its View controls (if available) are already created.
		 * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
		 **/
		onInit: function () {

			this.hanldeMessageDialog();
			this.getAppConfigData();
			this.getUsersService();
			this.getMetricsCredentials();
			var inTakeTable = this.getView().byId("inTakeTable");
			var tableHeader = this.byId("tableHeader");
			inTakeTable.addEventDelegate({
				onAfterRendering: function () {
					var oBinding = this.getBinding("rows");
					oBinding.attachChange(function (oEvent) {
						var oSource = oEvent.getSource();
						var count = oSource.iLength; //Will fetch you the filtered rows length
						var totalCount = oSource.oList.length;
						tableHeader.setText("Orders (" + count + "/" + totalCount + ")");
					});
				}
			}, inTakeTable);
			this.combinedFilter = [];
			var that = this;
			this.getOwnerComponent().getRouter(this).attachRoutePatternMatched(this._objectMatched, this);
		},

		_objectMatched: function (oEvent) {
			if (oEvent.getParameter("name") == 'picknpack') {
				sap.ui.core.BusyIndicator.hide();
				this.getView().byId("inTakeTable").clearSelection();
				var jsonModel = this.getOwnerComponent().getModel("jsonModel");
				jsonModel.setProperty("/tagArray", []);
				jsonModel.setProperty("/isSingleSelect", false);
				jsonModel.setProperty("/enableChangeGrowth", false);
				jsonModel.setProperty("/batchDetailButton", false);
				this.getMetricsCredentials();
				this.getUsersService();
				//	this.canItemData();
				this.loadLicenseData();
			}
		},
		canItemData: function (items) {
			var jsonModel = this.getOwnerComponent().getModel("jsonModel");
			return new Promise(function (fnResolve, fnReject) {
					var batchUrl = [];
				var fieldsItem = "&$select=" + ["ItemCode", "ItemName", "U_ISCANNABIS"].join();
				$.each(items, function (i, sObj) {
					var filters = "?$filter=ItemCode eq '" + sObj.ItemCode + "'";
					batchUrl.push({
						url: "/b1s/v2/Items" + filters + fieldsItem,
						method: "GET"
					});
				});
				jsonModel.setProperty("/errorTxt", []);
				jsonModel.setProperty("/get_Data", []);
				jsonModel.setProperty("/busy", true);
				this.createBatchCall(batchUrl, function () {
					jsonModel.setProperty("/busy", false);
					var errorTxt = jsonModel.getProperty("/errorTxt");
					if (errorTxt.length > 0) {
						sap.m.MessageBox.error(errorTxt.join("\n"));
					}
					jsonModel.setProperty("/canitemsList", JSON.parse(JSON.stringify(jsonModel.getProperty("/get_Data"))));
					return fnResolve(true);
				});
			}.bind(this));
		},

		loadPkgData: function () {
			var jsonModel = this.getOwnerComponent().getModel("jsonModel");
			var sLicnse = jsonModel.getProperty("/selectedLicense");
			var filters = "?$filter=Status ne '1' and U_Phase eq 'Package' and U_MetrcLicense eq " + "'" + sLicnse + "' ";
			sap.ui.core.BusyIndicator.show(0);
			this.readServiecLayer("/b1s/v2/sml.svc/CV_GH_BATCHQUERY_VW" + filters, function (data) {
				sap.ui.core.BusyIndicator.hide();
				jsonModel.setProperty("/packagesData", data.value);
			});
		},
		loadLicenseData: function () {
			var that = this;
			var compressedLisence = [];
			var jsonModel = this.getOwnerComponent().getModel("jsonModel");
			var authModel = sap.ui.getCore().getModel("authModel");
			jsonModel.setProperty("/busyView", true);
			var sFilters = "?$filter=Inactive eq 'tNO' and not(startswith(Sublevel1,'SYSTEM'))";
			var sSelect = "&$select=BinCode,U_MetrcLicense,U_MetrcLocation,U_Branch";
			var order = "&$orderby=U_MetrcLicense asc,BinCode asc";

			this.readServiecLayer("/b1s/v2/UsersService_GetCurrentUser", function (data2) {

				var userAccessLicense = JSON.parse(data2.U_License);
				if (userAccessLicense != null) {
					jsonModel.setProperty("/userAccessLicense", userAccessLicense);
				}
				this.readServiecLayer("/b1s/v2/BinLocations" + sFilters + sSelect + order, function (data) {
					if (userAccessLicense && userAccessLicense != undefined && userAccessLicense.length > 0) {
						$.each(userAccessLicense, function (i, m) {
							$.each(data.value, function (j, n) {
								if (m.key == n.U_MetrcLicense) {
									compressedLisence.push(n);
								}
							});
						});
						jsonModel.setProperty("/busyView", false);
						jsonModel.setProperty("/licenseList", compressedLisence);
						authModel.setProperty("/licenseList", compressedLisence);
						jsonModel.setProperty("/sLinObj", compressedLisence[0]);
						jsonModel.setProperty("/selectedLicense", compressedLisence[0].U_MetrcLicense);
						jsonModel.setProperty("/selectedLocation", compressedLisence[0].U_MetrcLocation);
						jsonModel.setProperty("/selectedBincode", compressedLisence[0].BinCode);
						jsonModel.setProperty("/selectedBranchNUM", compressedLisence[0].U_Branch);
						jsonModel.setProperty("/selectedLocationDesc", compressedLisence[0].BinCode + " - " + compressedLisence[0].U_MetrcLicense);
						jsonModel.refresh(true);
						that.loadMasterData(compressedLisence[0].U_MetrcLocation);
						//that.loadLocationData();
						//	that.loadPkgData();
					} else {
						jsonModel.setProperty("/busyView", false);
						sap.m.MessageBox.error("Locations not available for this user");
						// jsonModel.setProperty("/licenseList", data.value);
						// authModel.setProperty("/licenseList", data.value);
						// jsonModel.setProperty("/sLinObj", data.value[0]);
						// authModel.setProperty("/selectedLicense", data.value[0].U_MetrcLicense);
						// jsonModel.setProperty("/selectedLicense", data.value[0].U_MetrcLicense);
						// jsonModel.setProperty("/selectedLocation", data.value[0].U_MetrcLocation);
						// jsonModel.setProperty("/selectedBincode", data.value[0].BinCode);
						// jsonModel.setProperty("/selectedBranchNUM", data.value[0].U_Branch);
						// jsonModel.setProperty("/selectedLocationDesc", data.value[0].BinCode + " - " + data.value[0].U_MetrcLicense);
						// that.loadMasterData(data.value[0].U_MetrcLocation);
						//that.loadLocationData();
					}
				});
			});
		},

		onSearchLicense: function (evt) {
			var oItem = evt.getParameter("suggestionItem");
			var jsonModel = this.getOwnerComponent().getModel("jsonModel");
			if (oItem) {
				var sObj = oItem.getBindingContext("jsonModel").getObject();
				jsonModel.setProperty("/sLinObj", sObj);
				jsonModel.setProperty("/selectedLicense", sObj.U_MetrcLicense);
				jsonModel.setProperty("/selectedLocation", sObj.U_MetrcLocation);
				jsonModel.setProperty("/selectedBincode", sObj.BinCode);
				jsonModel.setProperty("/selectedWarehouse", sObj.Warehouse);
				jsonModel.setProperty("/selectedAbsEntry", sObj.AbsEntry);
				jsonModel.setProperty("/selectedBranchNUM", sObj.U_Branch);
				this.loadMasterData(sObj.U_MetrcLocation);
				//this.loadLocationData();
			} else if (evt.getParameter("clearButtonPressed")) {
				evt.getSource().fireSuggest();
			}
		},
		onSuggestLocation: function (event) {
			this.oSF = this.getView().byId("locDropDown");
			var sValue = event.getParameter("suggestValue"),
				aFilters = [];
			if (sValue) {
				aFilters = [
					new Filter([
						new Filter("BinCode", function (sText) {
							return (sText || "").toUpperCase().indexOf(sValue.toUpperCase()) > -1;
						}),
						new Filter("U_MetrcLicense", function (sDes) {
							return (sDes || "").toUpperCase().indexOf(sValue.toUpperCase()) > -1;
						})
					], false)
				];
			}
			this.oSF.getBinding("suggestionItems").filter(aFilters);
			this.oSF.suggest();
		},

		loadMasterData: function (licenseNo) {
			var that = this;
			var selectedLocation;
			var jsonModel = this.getOwnerComponent().getModel("jsonModel");
			var selectedLocation = jsonModel.getProperty("/selectedLocation");
			var selectedBincode = jsonModel.getProperty("/selectedBincode");
			this.getView().setBusy(true);

			var filters = "?$filter=DocumentStatus eq 'bost_Open' and U_ReadyPick eq 'Y' and BPLName ne 'CMS'";
			//var filters = "?$filter=DocumentStatus eq 'bost_Open' ";
			var fields = "&$select=" + ["CardCode", "CardName", "DocEntry", "DocDueDate", "CreationDate", "DocumentStatus", "DocNum",
				"DocTotal", "U_SNBICO", "U_ReadyPick", "BPLName"
			].join();
			var orderBy = "&$orderby=DocDueDate desc";
			this.readServiecLayer("/b1s/v2/Orders" + filters + fields + orderBy, function (data) {

				var cDate = new Date();
				var dateFormat = DateFormat.getDateTimeInstance({
					pattern: "KK:mm:ss a"
				});
				var refreshText = dateFormat.format(cDate);
				jsonModel.setProperty("/refreshText", "Last Updated " + refreshText);
				jsonModel.setProperty("/refreshState", "Success");
				that.byId("tableHeader").setText("Orders (" + data.value.length + ")");
				jsonModel.setProperty("/OrdersData", data.value);
				that.getView().setBusy(false);
			});
			this.loadPkgData();
		},

		//transfer template
		tempNEWphoneNum: function () {
			var jsonModel = this.getOwnerComponent().getModel("jsonModel");
			var transphoneNum = jsonModel.getProperty("/driverDataphoneNUM");
			if (transphoneNum == "") {
				jsonModel.setProperty("/valueStatephoneNum", "Error");
				jsonModel.setProperty("/valueStateTextphoneNum", "Please enter phone number");
			} else {
				jsonModel.setProperty("/valueStatephoneNum", "None");
				jsonModel.setProperty("/valueStateTextphoneNum", "");
			}
		},

		handleTransferTemplate: function () {
			var inTakeTable = this.getView().byId("inTakeTable");
			var sIndex = inTakeTable.getSelectedIndex();
			if (sIndex === null || sIndex === -1) {
				sap.m.MessageToast.show("Please select Order");
				return;
			}
			var sObj = inTakeTable.getContextByIndex(sIndex).getObject();
			this.selectedTableObj = sObj;
			var that = this;
			var jsonModel = this.getOwnerComponent().getModel("jsonModel");
			var packagesData = jsonModel.getProperty("/packagesData");
			var sModel = new sap.ui.model.json.JSONModel();
			sModel.setProperty("/packagesData", packagesData);
			var selectedLicense = jsonModel.getProperty("/selectedLicense");
			if (!this.transTemDialog) {
				this.transTemDialog = sap.ui.xmlfragment("TransTem", "com.9b.picknpack.view.fragments.TransferTemplate", this);
				this.getView().addDependent(this.transTemDialog);
			}
			that.getMetrcTags();
			that.transTemDialog.open();
			// that.loadTagsDataInPkg();
			that.loadLocationsDataInPkg();
			var oDateTimePicker = sap.ui.core.Fragment.byId("TransTem", "EstArrival");
			var oCurrentDate = new Date();
			oCurrentDate.setHours(17, 0, 0, 0);
			var formattedDateTime = sap.ui.core.format.DateFormat.getDateTimeInstance({
				pattern: "MMM-dd-yyyy hh:mm a"
			}).format(oCurrentDate);
			oDateTimePicker.setValue(formattedDateTime);

			var oDateTimePicker2 = sap.ui.core.Fragment.byId("TransTem", "EstDeparture");
			var oCurrentDate2 = new Date();
			oCurrentDate2.setHours(6, 0, 0, 0);
			var formattedDateTime2 = sap.ui.core.format.DateFormat.getDateTimeInstance({
				pattern: "MMM-dd-yyyy hh:mm a"
			}).format(oCurrentDate2);
			oDateTimePicker2.setValue(formattedDateTime2);

			var TransferTemDocLines = [];
			var transTemplate = {
				customer: sObj.CardName,
				customerCode: sObj.CardCode,
				salesOrder: sObj.DocNum,
				temName: "",
				transType: "",
				deliveryDate: "",
				arrivalDate: "",
				plannedRoute: "",
				driverDetail: "",
				vehicleDetail: "",
				shiptoInput: "",
				transporter: "",
				valueStateTextdriver: "",
				valueStatephone: "None",
				valueStateTextphone: "",
				valueStateTextvehicle: "",
				valueStateTexttranspoter: "",
				valueStateTextplannedroute: "",
				valueStateTextTemplatetype: "",
				valueStateTextTemplatename: "",
				valueStateshipinput: "None",
				valueStatecustomer: "None",
				valueStateTextCustomer: "",
				valueStateTextshipinput: "",
				valueStateTextsalesorder: "",
				valueStatesalesorder: "None",
				valueStatetemplatename: "None",
				valueStatetemplattype: "None",
				valueStateestdeparture: "None",
				valueStateestarrrival: "None",
				valueStateplannedroute: "None",
				valueStatetranspoter: "None",
				valueStatedriver: "None",
				valueStatevehicle: "None"
			};
			this.loadDropDownsForTransTemplate(sObj.CardCode, sObj.DocNum, sObj.DocEntry);

			this.getModel("jsonModel").setProperty("/transTemplate", transTemplate);
			this.getModel("jsonModel").setProperty("/driverDataphoneNUM", "");
			jsonModel.setProperty("/shippedQtyEditable", false);
			jsonModel.setProperty("/SalesOrderData", []);
			jsonModel.setProperty("/valueStatecustomer", "None");
			jsonModel.setProperty("/valueStateTextCustomer", "");
			jsonModel.setProperty("/valueStatesalesorder", "None");
			jsonModel.setProperty("/valueStateTextsalesorder", "");
			jsonModel.setProperty("/valueStateshipinput", "None");
			jsonModel.setProperty("/valueStateTextshipinput", "Please enter ship to");
			jsonModel.setProperty("/valueStatetemplatename", "None");
			jsonModel.setProperty("/valueStateTextTemplatename", "");
			jsonModel.setProperty("/valueStatetemplattype", "None");
			jsonModel.setProperty("/valueStateTextTemplatetype", "");
			jsonModel.setProperty("/valueStateplannedroute", "None");
			jsonModel.setProperty("/valueStateTextplannedroute", "");
			jsonModel.setProperty("/valueStatetranspoter", "None");
			jsonModel.setProperty("/valueStateTexttranspoter", "");
			jsonModel.setProperty("/valueStatedriver", "None");
			jsonModel.setProperty("/valueStateTextdriver", "");
			jsonModel.setProperty("/valueStatevehicle", "None");
			jsonModel.setProperty("/valueStateTextvehicle", "");
			jsonModel.setProperty("/valueStatephoneNum", "None");
			jsonModel.setProperty("/valueStateTextphoneNum", "");
			jsonModel.setProperty("/STATUS", "None");
			jsonModel.setProperty("/STATUSTXT", "");
			//jsonModel.setProperty("/TransferTemDocLines", []);
			sap.ui.core.Fragment.byId("TransTem", "lineTable").setModel(sModel);
		},

		getMetrcTags: function () {
			var jsonModel = this.getOwnerComponent().getModel("jsonModel");
			var metrcData = jsonModel.getProperty("/metrcData");
			if (metrcData && metrcData.U_NACST === "X") {
				var that = this;
				var licenseNo = jsonModel.getProperty("/selectedLicense");
				var metrcUrl = "/tags/v2/package/available?licenseNumber=" + jsonModel.getProperty("/selectedLicense");
				this.callMetricsGETService(metrcUrl, function (itemData) {
					jsonModel.setProperty("/metrcTags", itemData);
				}, function (error) {
					sap.m.MessageToast.show(JSON.stringify(error));
				});
			}
		},
		onChangeNewPkgForTransfer: function (evt) {
			var jsonModel = this.getOwnerComponent().getModel("jsonModel");
			var metrcData = jsonModel.getProperty("/metrcData");
			var eTag = evt.getParameter("value");
			var sPath = evt.getSource().getBindingContext("jsonModel").getPath();
			var sLObj = evt.getSource().getBindingContext("jsonModel").getObject();
			var newpkg = [];
			var linesData = evt.getSource().getModel("jsonModel").getProperty("/TransferTemDocLines");
			var metrcTags = jsonModel.getProperty("/metrcTags");
			$.each(linesData, function (i, e) {
				if (e.NEWPKG && e.NEWPKG !== "Select a New Tag") {
					newpkg.push(e.NEWPKG);
				}
			});
			var checkState, newTagStatus;
			var duplicatesArr = this.checkForDuplicates(newpkg);
			if (duplicatesArr.indexOf(eTag) !== -1) {
				sLObj.STATUSTAG = "Error";
				sLObj.TAGTXT = "Duplicate tags found";
			} else {
				if (metrcData && metrcData.U_NACST === "X") {
					let isAviable = metrcTags.filter((tags) => tags.Label === eTag);
					if (isAviable && isAviable.length > 0) {
						sLObj.STATUSTAG = "None";
						sLObj.TAGTXT = "";
						sLObj.isTagValid = true;
					} else {
						sLObj.STATUSTAG = "Error";
						sLObj.TAGTXT = "Invalid Tag";
						sLObj.isTagValid = false;
					}
				} else {
					sLObj.STATUSTAG = "None";
					sLObj.TAGTXT = "";
					sLObj.isTagValid = true;
				}

				jsonModel.setProperty(sPath, sLObj);
			}
		},
		loadDropDownsForTransTemplate: function (CardCode, DocNum, DocEntry) {
			var jsonModel = this.getOwnerComponent().getModel("jsonModel");
			jsonModel.setProperty("/BPDataBusy", true);
			var that = this;
			var busPartner = [];
			var custFilters = "?$select=CardCode,CardName,CardForeignName,Address,City,Country,ZipCode&$filter=CardType eq 'cCustomer'";
			this.readServiecLayer("/b1s/v2/BusinessPartners" + custFilters, function (bpData) {
				jsonModel.setProperty("/BPData", bpData.value);
				$.each(bpData.value, function (i, e) {
					if (e.CardForeignName != null) {
						busPartner.push(e);
					}
				});
				jsonModel.setProperty("/busPartnerData", busPartner);
				jsonModel.setProperty("/BPDataBusy", false);
			});
			jsonModel.setProperty("/TransporterDataBusy", true);
			this.readServiecLayer("/b1s/v2/U_NTRANS", function (transData) {
				jsonModel.setProperty("/TransporterData", transData.value);
				jsonModel.setProperty("/TransporterDataBusy", false);
			});
			jsonModel.setProperty("/DriverData", []);
			jsonModel.setProperty("/VehicleData", []);
			that.onCustomerSelectTemp(CardCode);
			that.onSalesOrderSelect(DocNum, DocEntry);
		},
		loadTagsDataInPkg: function (evt) {
			var that = this;
			var jsonModel = this.getOwnerComponent().getModel("jsonModel");
			var licenseNo = jsonModel.getProperty("/selectedLicense");
			jsonModel.setProperty("/ComboBoxBusy", true);
			var metrcUrl = "/tags/v2/package/available?licenseNumber=" + jsonModel.getProperty("/selectedLicense");
			this.callMetricsGETService(metrcUrl, function (itemData) {
				jsonModel.setProperty("/harvestTagsData", itemData);
			}, function (error) {
				that.getView().setBusy(false);
				sap.m.MessageToast.show(JSON.stringify(error));
			});
		},
		loadLocationsDataInPkg: function (evt) {
			var jsonModel = this.getView().getModel("jsonModel");
			var licenseNo = jsonModel.getProperty("/selectedLicense");
			var filters = "?$filter=U_MetrcLicense eq " + "'" + licenseNo + "' and not(startswith(BinCode,'LIC'))";
			var fields = "&$select=" + ["U_MetrcLicense", "U_MetrcLocation", "Sublevel2", "BinCode", "AbsEntry", "Warehouse"].join();
			jsonModel.setProperty("/ComboBoxBusy", true);
			this.readServiecLayer("/b1s/v2/BinLocations" + filters + fields, function (data) {
				if (data.value.length > 0) {
					jsonModel.setProperty("/ComboBoxBusy", false);
					jsonModel.setProperty("/harvestLocData", data.value);
				} else {
					jsonModel.setProperty("/ComboBoxBusy", false);
					jsonModel.setProperty("/harvestLocData", []);
				}
			});
		},

		onCustomerSelectTemp: function (sCustomer) {
			var jsonModel = this.getOwnerComponent().getModel("jsonModel");
			jsonModel.setProperty("/SalesOrderData", []);
			jsonModel.setProperty("/valueStatecustomer", "None");
			jsonModel.setProperty("/valueStateTextCustomer", "");
			jsonModel.setProperty("/orderDataBusy", true);
			jsonModel.setProperty("/driverDataphoneNUM", "");
			jsonModel.setProperty("/valueStatecustomer", "None");
			jsonModel.setProperty("/valueStateTextCustomer", "");
			jsonModel.setProperty("/orderDataBusy", true);
			jsonModel.setProperty("/TransporterData", "");
			jsonModel.setProperty("/DriverData", "");
			jsonModel.setProperty("/VehicleData", "");
			//var sCustomer = evt.getSource().getSelectedKey();
			var selectedLicense = jsonModel.getProperty("/selectedLicense");
			if (sCustomer != "") {
				//	var tFilter = "?$filter=U_CardCode eq '" + sCustomer + "'";
				var tFilter = "?$filter=(contains(U_CardCode,'" + sCustomer + "'))";
				this.readServiecLayer("/b1s/v2/U_NTRANS" + tFilter, function (transData) {
					jsonModel.setProperty("/TransporterData", transData.value);
					jsonModel.setProperty("/TransporterDataBusy", false);
					if (transData.value.length > 0) {
						jsonModel.setProperty("/valueStatetranspoter", "None");
						jsonModel.setProperty("/valueStateTexttranspoter", "");
						jsonModel.setProperty("/transTemplate/transporter", transData.value[0].Code);

					}
				});
				//	var sFilters = "?$filter=U_NTRAN eq '" + transData.value[0].Code + "' and U_CardCode eq '" + sCustomer + "' ";
				this.readServiecLayer("/b1s/v2/U_DRIVERDETAILS" + tFilter, function (driverDetails) {
					jsonModel.setProperty("/DriverData", driverDetails.value);
					jsonModel.setProperty("/valueStatedriver", "None");
					jsonModel.setProperty("/valueStateTextdriver", "");
					jsonModel.setProperty("/driverDataBusy", false);
					if (driverDetails.value.length > 0) {
						jsonModel.setProperty("/transTemplate/driverDetail", driverDetails.value[0].Code);
						this.ondriverdetailsChange();
					}
				});
				jsonModel.setProperty("/vehicleDataBusy", true);
				this.readServiecLayer("/b1s/v2/U_VEHICLEDETAILS" + tFilter, function (vehicleDetails) {
					jsonModel.setProperty("/VehicleData", vehicleDetails.value);
					jsonModel.setProperty("/valueStatevehicle", "None");
					jsonModel.setProperty("/valueStateTextvehicle", "");
					jsonModel.setProperty("/vehicleDataBusy", false);
					if (vehicleDetails.value.length > 0) {
						jsonModel.setProperty("/transTemplate/vehicleDetail", vehicleDetails.value[0].Code);
					}
				});
			} else {
				this.readServiecLayer("/b1s/v2/U_NTRANS", function (transData) {
					jsonModel.setProperty("/TransporterData", transData.value);
					jsonModel.setProperty("/TransporterDataBusy", false);
					jsonModel.setProperty("/shiptoDropoDownVisible", false);
					jsonModel.setProperty("/shiptoINPUTVisible", true);
				});
			}
		},
		onSalesOrderSelect: function (sOrder, DocEntry) {
			var jsonModel = this.getOwnerComponent().getModel("jsonModel");
			jsonModel.setProperty("/tableBusy", true);
			jsonModel.setProperty("/valueStatesalesorder", "None");
			jsonModel.setProperty("/valueStateTextsalesorder", "");
			var orderDataArray = [];
			//var sOrder = evt.getSource().getSelectedKey();
			var sSelect = "?$select=DocumentLines,AddressExtension,DocNum";
			var sFilter = "&$filter=DocumentStatus eq 'bost_Open' and DocNum eq " + sOrder;
			var sort = "&$sort=DocNum"
				//this.readServiecLayer("/b1s/v2/Orders" + sSelect + sFilter, function (orderData) {

				jsonModel.setProperty("/TransferTemDocLines", []);
				
			this.readServiecLayer("/b1s/v2/Orders(" + DocEntry + ")", function (orderData) {
				if (orderData.DocumentLines.length > 0) {
					var batchNumbersData = [];
					$.each(orderData.DocumentLines, function (i, Obj) {
						if (Obj.LineStatus == "bost_Open") {
							Obj.shippedQuantityfromReqQty = Obj.RemainingOpenQuantity;
							Obj.SHOWNEWPKG = false;
							if (Obj.BatchNumbers.length > 0) {
								Obj.BatchNumber = Obj.BatchNumbers[0].BatchNumber;
								Obj.ManufacturerSerialNumber = Obj.BatchNumbers[0].ManufacturerSerialNumber; //by susmita
								//	Obj.AQTY = Obj.BatchNumbers[0].Quantity;
								$.grep(Obj.BatchNumbers, function (BatchNo) {
									batchNumbersData.push(BatchNo.BatchNumber);
								})

							}
							orderDataArray.push(Obj);
						}
					});
					/*	if (orderDataArray.length > 0) {
							this.canItemData(orderDataArray);
						}
						if (batchNumbersData.length > 0) {
							this.getQtyFromBatchQuery(batchNumbersData, orderDataArray);
						} else {
							jsonModel.setProperty("/TransferTemDocLines", orderDataArray);
						}*/
					// --- Inside your controller ---
					if (orderDataArray.length > 0) {
						this.canItemData(orderDataArray).then(() => {
							if (batchNumbersData.length > 0) {
								this.getQtyFromBatchQuery(batchNumbersData, orderDataArray);
							} else {
								jsonModel.setProperty("/TransferTemDocLines", orderDataArray);
							}
						});
					} else {
						if (batchNumbersData.length > 0) {
							this.getQtyFromBatchQuery(batchNumbersData, orderDataArray);
						} else {
							jsonModel.setProperty("/TransferTemDocLines", orderDataArray);
						}
					}

					//	this.callItemsForCost();
					var itemsData = [];
					orderDataArray.sort(function (a, b) {
						return a.LineNum - b.LineNum;
					});
					$.each(orderDataArray, function (i, Obj) {
						if (Obj.LineStatus == "bost_Open") {
							Obj.shippedQuantityfromReqQty = Obj.RemainingOpenQuantity;
							//	orderDataArray.push(Obj);
						}
						itemsData.push(Obj.ItemCode);
					});
					if (itemsData.length > 0) {
						this.getReqItems(itemsData);
					}

					jsonModel.setProperty("/transTemplate/shiptoInput", orderData.AddressExtension.U_METRCS);
				}
				jsonModel.setProperty("/tableBusy", false);
			});
		},
		callItemsForCost: function () {
			var jsonModel = this.getOwnerComponent().getModel("jsonModel");
			var fields22 = "?$select=" + ["ItemName", "ItemsGroupCode", "ItemCode", "U_MCAT", "ProdStdCost", "U_NSTNM", "InventoryUOM"].join();
			this.readServiecLayer("/b1s/v2/Items" + fields22, function (data2) {
				jsonModel.setProperty("/ComboBoxBusy", false);
				jsonModel.setProperty("/allItemList", data2.value);
			});
		},
		onTransportChange: function (evt) {
			var sObj = evt.getParameter("selectedItem").getBindingContext("jsonModel").getObject();
			var jsonModel = this.getOwnerComponent().getModel("jsonModel");
			jsonModel.setProperty("/driverDataphoneNUM", "");
			jsonModel.setProperty("/driverDataBusy", true);
			jsonModel.setProperty("/valueStatevehicle", "None");
			jsonModel.setProperty("/valueStateTextvehicle", "");
			var sFilters = "?$filter=U_NTRAN eq " + "'" + sObj.Code + "' ";
			this.readServiecLayer("/b1s/v2/U_DRIVERDETAILS" + sFilters, function (driverDetails) {
				jsonModel.setProperty("/DriverData", driverDetails.value);
				jsonModel.setProperty("/driverDataBusy", false);
				this.ondriverdetailsChange();
			});
			jsonModel.setProperty("/vehicleDataBusy", true);
			this.readServiecLayer("/b1s/v2/U_VEHICLEDETAILS" + sFilters, function (vehicleDetails) {
				jsonModel.setProperty("/VehicleData", vehicleDetails.value);
				jsonModel.setProperty("/vehicleDataBusy", false);
			});
		},
		ondriverdetailsChange: function (evt) {
			var jsonModel = this.getOwnerComponent().getModel("jsonModel");
			if (evt == undefined) {
				var DriverData = jsonModel.getProperty("/DriverData");
				if (DriverData.length > 0) {
					jsonModel.setProperty("/driverDataphoneNUM", DriverData[0].U_NPHNE);
				}
			} else {
				var sObj = evt.getParameter("selectedItem").getBindingContext("jsonModel").getObject();
				jsonModel.setProperty("/driverDataphoneNUM", sObj.U_NPHNE);
			}
		},
		prepareListItem: function (sId, oContext) {
			var sObj = oContext.getObject();
			//	sObj.fLineNum = Number(sObj.LineNum) + 1;
			var jsonModel = this.getOwnerComponent().getModel("jsonModel");
			var canitemsList = jsonModel.getProperty("/canitemsList");
			var packagesData = jsonModel.getProperty("/packagesData");
			var rObj = $.grep(packagesData, function (pkgObj) {
				if (pkgObj.METRCUID === sObj.BatchNumber) {
					return pkgObj;
				}
			});

			var rItem = $.grep(canitemsList, function (cItem) {
				if (cItem.ItemCode === sObj.ItemCode) {
					return cItem;
				}
			});
			var isCannItem = false;
			if (rItem.length > 0 && rItem[0].U_ISCANNABIS === "Y") {
				isCannItem = true;
			}
			var BatchDetail = [];
			var totalAQty = 0;
			$.each(sObj.BatchNumbers, function (i, e) {
				BatchDetail.push(e.BatchNumber + " - " + e.ManufacturerSerialNumber);
				totalAQty = totalAQty + e.Quantity;
			});
			sObj.totalAQty = totalAQty;
			var multipleBatches = false;
			if (BatchDetail.length > 0) {
				multipleBatches = true;
			}
			sObj.BatchDetail = BatchDetail.join("\n");
			var tableModel = new sap.ui.model.json.JSONModel();
			tableModel.setProperty("/pkgData", rObj);
			sObj.pkgData = rObj;
			if (rObj.length > 0) {
				sObj.sourcePkgData = rObj[0];
			} else {
				sObj.sourcePkgData = {};
			}

			sObj.isCannItem = !isCannItem;
			var shippedInput;
			if (sObj.isCannItem) {
				shippedInput = new sap.m.Input({
					value: '{jsonModel>shippedQuantityfromReqQty}'
				});
			} else {
				shippedInput = new sap.m.Text({
					text: '{jsonModel>shippedQuantityfromReqQty}'
				});
			}
			var pkgInput = new sap.m.Text({
				//	text: '{jsonModel>BatchNumber} - {jsonModel>ManufacturerSerialNumber}'
				text: '{jsonModel>BatchDetail}'
			});
			sObj.SHOWNEWPKG = false;
			if (!multipleBatches || (sObj.AQTY !== sObj.shippedQuantityfromReqQty)) {
				sObj.SHOWNEWPKG = true;
				sObj.isTagValid = false;
				/*var newPkgSelect = new sap.m.Select({
					forceSelection: true,
					width: "100%",
					selectedKey: "{jsonModel>NEWPKG}",
					valueState: "{jsonModel>STATUSTAG}",
					visible: "{jsonModel>SHOWNEWPKG}",
					valueStateText: "{jsonModel>TAGTXT}",
					items: {
						path: '/harvestTagsData',
						template: new sap.ui.core.Item({
							key: "{Label}",
							text: "{Label}"
						})
					},
					change: [this.onChangeNewPkgForTransfer, this],
				});*/
				var newPkgSelect = new sap.m.Input({
					showValueHelp: false,
					placeholder: "Scan a package tag",
					width: "80%",
					value: "{jsonModel>NEWPKG}",
					//	valueHelpIconSrc: "sap-icon://bar-code",
					valueState: "{jsonModel>STATUSTAG}",
					valueStateText: "{jsonModel>TAGTXT}",
					visible: "{jsonModel>SHOWNEWPKG}",
					change: [this.onChangeNewPkgForTransfer, this],
				});
				/*	var harvestTagsData = jsonModel.getProperty("/harvestTagsData");
					var cloneHarvestTagData = JSON.parse(JSON.stringify(harvestTagsData));
					var tableModel2 = new sap.ui.model.json.JSONModel();
					newPkgSelect.setModel(tableModel2);
					var dummyObj = {
						Label: "Select a New Tag"
					};
					cloneHarvestTagData.unshift(dummyObj);
					tableModel2.setProperty("/harvestTagsData", cloneHarvestTagData);
					sObj.NEWPKG = "Select a New Tag";*/
			}

			return new sap.m.ColumnListItem({
				cells: [
					new sap.m.Text({
						text: "{jsonModel>LineNum}"
					}),
					new sap.m.Text({
						text: "{jsonModel>ItemCode} {jsonModel>ItemDescription}"
					}),
					new sap.m.Text({
						text: "{jsonModel>RemainingOpenQuantity}"
					}),
					new sap.m.Text({
						text: "{jsonModel>UoMCode}"
					}),
					new sap.m.Text({
						text: "{jsonModel>UnitPrice}"
					}),
					new sap.m.VBox({
						items: [pkgInput,
							newPkgSelect
						]
					}),
					new sap.m.Text({
						text: "{jsonModel>AQTY}"
					}),
					shippedInput
				]
			});
		},

		onConfirmTemplateTranfer: function () {
			var that = this;
			var isValidated = true;
			var jsonModel = this.getOwnerComponent().getModel("jsonModel");
			jsonModel.setProperty("/busyView", true);
			var transTemplate = jsonModel.getProperty("/transTemplate");
			if (!transTemplate.customer) {
				jsonModel.setProperty("/valueStatecustomer", "Error");
				jsonModel.setProperty("/valueStateTextCustomer", "Please select customer");
				isValidated = false;
			} else {
				jsonModel.setProperty("/valueStatecustomer", "None");
				jsonModel.setProperty("/valueStateTextCustomer", "");
			}
			if (!transTemplate.salesOrder) {
				jsonModel.setProperty("/valueStatesalesorder", "Error");
				jsonModel.setProperty("/valueStateTextsalesorder", "Please select sales order");
				isValidated = false;
			} else {
				jsonModel.setProperty("/valueStatesalesorder", "None");
				jsonModel.setProperty("/valueStateTextsalesorder", "");
			}
			if (!transTemplate.shiptoInput) {
				jsonModel.setProperty("/valueStateshipinput", "Error");
				jsonModel.setProperty("/valueStateTextshipinput", "Please enter ship to");
				isValidated = false;
			} else {
				jsonModel.setProperty("/valueStateshipinput", "None");
				jsonModel.setProperty("/valueStateTextshipinput", "");
			}
			if (!transTemplate.temName) {
				jsonModel.setProperty("/valueStatetemplatename", "Error");
				jsonModel.setProperty("/valueStateTextTemplatename", "Please enter template name");
				isValidated = false;
			} else {
				jsonModel.setProperty("/valueStatetemplatename", "None");
				jsonModel.setProperty("/valueStateTextTemplatename", "");
			}
			if (!transTemplate.transType) {
				jsonModel.setProperty("/valueStatetemplattype", "Error");
				jsonModel.setProperty("/valueStateTextTemplatetype", "Please enter template type");
				isValidated = false;
			} else {
				jsonModel.setProperty("/valueStatetemplattype", "None");
				jsonModel.setProperty("/valueStateTextTemplatetype", "");
			}
			if (!transTemplate.plannedRoute) {
				jsonModel.setProperty("/valueStateplannedroute", "Error");
				jsonModel.setProperty("/valueStateTextplannedroute", "Please enter planned route");
				isValidated = false;
			} else {
				jsonModel.setProperty("/valueStateplannedroute", "None");
				jsonModel.setProperty("/valueStateTextplannedroute", "");
			}
			if (!transTemplate.transporter) {
				jsonModel.setProperty("/valueStatetranspoter", "Error");
				jsonModel.setProperty("/valueStateTexttranspoter", "Please select transporter");
				isValidated = false;
			} else {
				jsonModel.setProperty("/valueStatetranspoter", "None");
				jsonModel.setProperty("/valueStateTexttranspoter", "");
			}
			if (!transTemplate.driverDetail) {
				jsonModel.setProperty("/valueStatedriver", "Error");
				jsonModel.setProperty("/valueStateTextdriver", "Please select driver detail");
				isValidated = false;
			} else {
				jsonModel.setProperty("/valueStatedriver", "None");
				jsonModel.setProperty("/valueStateTextdriver", "");
			}

			if (jsonModel.getProperty("/driverDataphoneNUM") == "" || jsonModel.getProperty("/driverDataphoneNUM") == "NULL" || jsonModel.getProperty(
					"/driverDataphoneNUM") == null) {
				jsonModel.setProperty("/valueStatephoneNum", "Error");
				jsonModel.setProperty("/valueStateTextphoneNum", "Please enter phone number");
				isValidated = false;
			} else {
				jsonModel.setProperty("/valueStatephoneNum", "None");
				jsonModel.setProperty("/valueStateTextphoneNum", "");
			}

			transTemplate.vehicleDetail = sap.ui.core.Fragment.byId("TransTem", "vehicleDetails").getSelectedKey();
			if (!transTemplate.vehicleDetail) {
				jsonModel.setProperty("/valueStatevehicle", "Error");
				jsonModel.setProperty("/valueStateTextvehicle", "Please select vehicle detail");
				isValidated = false;
			} else {
				jsonModel.setProperty("/valueStatevehicle", "None");
				jsonModel.setProperty("/valueStateTextvehicle", "");
			}
			var sPackages = jsonModel.getProperty("/TransferTemDocLines");
			var linesValid = true;
			$.each(sPackages, function (lineNum, sObj) {
				if (sObj.SHOWNEWPKG) {
					if (sObj.SHOWNEWPKG && !sObj.NEWPKG) {
						sObj.STATUSTAG = "Error";
						sObj.TAGTXT = "Please select valid Tag";
						linesValid = false;
					} else if (!sObj.isTagValid) {
						sObj.STATUSTAG = "Error";
						sObj.TAGTXT = "Invalid Tag";
						linesValid = false;
					} else {
						sObj.STATUSTAG = "None";
						sObj.TAGTXT = "";
					}
				}
			});

			if (isValidated && linesValid) {
				that.isTransferCallDone = false;
				setTimeout(function () {
					var shippedInputId = sap.ui.core.Fragment.byId("TransferTemDocLines", "shippedInputId");
					var customer = sap.ui.core.Fragment.byId("TransTem", "customer");
					//	var customerObj = customer.getSelectedItem().getBindingContext("jsonModel").getObject();
					//	var salesOrder = sap.ui.core.Fragment.byId("TransTem", "salesOrder");
					//	var salesOrderObj = salesOrder.getSelectedItem().getBindingContext("jsonModel").getObject();
					var driverDetails = sap.ui.core.Fragment.byId("TransTem", "driverDetails");
					var driverObj = driverDetails.getSelectedItem().getBindingContext("jsonModel").getObject();
					var vehicleDetails = sap.ui.core.Fragment.byId("TransTem", "vehicleDetails");
					var vehicleObj = vehicleDetails.getSelectedItem().getBindingContext("jsonModel").getObject();
					var tranporterDetails = sap.ui.core.Fragment.byId("TransTem", "transporter");
					var tranporterObj = tranporterDetails.getSelectedItem().getBindingContext("jsonModel").getObject();
					//	var baseLine = salesOrder.getSelectedItem().getBindingContext("jsonModel").getPath().split("/")[2];
					var deptDate = sap.ui.core.Fragment.byId("TransTem", "EstDeparture").getValue();
					var arrDate = sap.ui.core.Fragment.byId("TransTem", "EstArrival").getValue();
					var payloadTransfer = {
						"CardCode": transTemplate.customerCode,
						"DocDueDate": that.convertUTCDateMETRC(arrDate),
						"BPL_IDAssignedToInvoice": jsonModel.getProperty("/sLinObj").U_Branch,
						"U_Driver": transTemplate.driverDetail,
						"U_Vehicle": transTemplate.vehicleDetail,
						"U_Transfer": transTemplate.temName,
						"U_TransferType": transTemplate.transType,
						"OpeningRemarks": transTemplate.plannedRoute,
						//	"U_SNBICO": salesOrderObj.U_SNBICO,
						"U_DelDate": that.convertUTCDateMETRC(arrDate),
						DocumentLines: []
					};
					var itemObj, updatePayload;
					var metricPayloadForTT = [];
					var metrcObj = {
						Name: transTemplate.temName,
						TransporterFacilityLicenseNumber: tranporterObj.Code,
						InvoiceNumber: jsonModel.getProperty("/transTemplate/salesOrder"),
						//	DriverOccupationalLicenseNumber: driverObj.U_NLCNM,
						DriverName: driverObj.Name,
						DriverLicenseNumber: driverObj.U_NLCNM,
						PhoneNumberForQuestions: jsonModel.getProperty("/driverDataphoneNUM"), //driverObj.U_NPHNE,
						VehicleMake: vehicleObj.U_NVHMK,
						VehicleModel: vehicleObj.U_NVHMD,
						VehicleLicensePlateNumber: vehicleObj.U_NVHLC,
						Destinations: [{
							RecipientLicenseNumber: jsonModel.getProperty("/transTemplate/shiptoInput"),
							TransferTypeName: transTemplate.transType,
							PlannedRoute: jsonModel.getProperty("/transTemplate/plannedRoute"),
							EstimatedDepartureDateTime: that.convertUTCDateMETRC(deptDate),
							EstimatedArrivalDateTime: that.convertUTCDateMETRC(arrDate),
							Transporters: [{
								TransporterFacilityLicenseNumber: tranporterObj.Code,
								//	DriverOccupationalLicenseNumber: "U_NLCNM",
								DriverName: driverObj.Name,
								DriverLicenseNumber: driverObj.U_NLCNM,
								PhoneNumberForQuestions: jsonModel.getProperty("/driverDataphoneNUM"), //driverObj.U_NPHNE,
								VehicleMake: vehicleObj.U_NVHMK,
								VehicleModel: vehicleObj.U_NVHMD,
								VehicleLicensePlateNumber: vehicleObj.U_NVHLC,
								IsLayover: false,
								EstimatedDepartureDateTime: that.convertUTCDateMETRC(deptDate),
								EstimatedArrivalDateTime: that.convertUTCDateMETRC(arrDate),
							}],
							Packages: []
						}]
					};
					var newPkgBatchData = [],
						newPkgMETRCData = [],
						newPkgTags = [],
						cObj;
					$.each(sPackages, function (lineNum, sObj) {
						if (sObj.NEWPKG !== undefined && sObj.NEWPKG !== "" && sObj.NEWPKG !== "Select a New Tag") {
							cObj = {...sObj
							};
							that.createPkgForTransfer(cObj, that, payloadTransfer, newPkgMETRCData);
							newPkgTags.push(sObj.NEWPKG);
						}

						var insideDocumentLines = {};
						itemObj = {
							"LineNum": lineNum,
							"ItemCode": sObj.ItemCode,
							"Quantity": sObj.shippedQuantity,
							"WarehouseCode": sObj.WarehouseCode,
							//	"U_InternalBatch": sObj.PACKAGE[0],
							"U_Strain": "",
							"BaseType": 17,
							"BaseEntry": sObj.DocEntry,
							"BaseLine": sObj.LineNum,
							"CostingCode": sObj.CostingCode,
							"COGSCostingCode": sObj.COGSCostingCode,
							BatchNumbers: []
						};
						if (sObj.NEWPKG !== undefined && sObj.NEWPKG !== "" && sObj.NEWPKG !== "Select a New Tag") {
							insideDocumentLines.BatchNumber = sObj.NEWPKG;
							insideDocumentLines.Quantity = Number(sObj.shippedQuantityfromReqQty);
							itemObj.BatchNumbers.push(insideDocumentLines);
						} else {
							var batchNumLength = sObj.BatchNumbers.length;
							$.each(sObj.BatchNumbers, function (i, e) {
								var insideDocumentLinesClone = {};
								insideDocumentLinesClone.BatchNumber = e.BatchNumber;
								if (batchNumLength == 1) {
									insideDocumentLinesClone.Quantity = Number(sObj.shippedQuantityfromReqQty);
								} else {
									insideDocumentLinesClone.Quantity = Number(e.Quantity);
								}
								itemObj.BatchNumbers.push(insideDocumentLinesClone);
							});

						}
						//	insideDocumentLines.Quantity = Number(sObj.shippedQuantityfromReqQty);
						//	itemObj.BatchNumbers.push(insideDocumentLines);

						payloadTransfer.DocumentLines.push(itemObj);

						var dpkgObj, dpTag;
						if (sObj.AQTY && !sObj.isCannItem) {
							if (sObj.NEWPKG !== undefined && sObj.NEWPKG !== "" && sObj.NEWPKG !== "Select a New Tag") {
								dpTag = sObj.NEWPKG;
								dpkgObj = {
									PackageLabel: dpTag,
									WholesalePrice: null
								};
								metrcObj.Destinations[0].Packages.push(dpkgObj);
							} else {
								$.each(sObj.BatchNumbers, function (i, e) {
									dpkgObj = {
										PackageLabel: e.BatchNumber,
										WholesalePrice: null
									};
									metrcObj.Destinations[0].Packages.push(dpkgObj);
								});
							}

						}
					});
					var checkForDuplicates = that.checkForDuplicates(newPkgTags);
					if (checkForDuplicates.length > 0) {
						sap.m.MessageToast.show("Duplicate tags found");
						return;
					}
					metricPayloadForTT.push(metrcObj);
					var TransferTemDocLines = jsonModel.getProperty("/TransferTemDocLines");
					var ordersPatchPayload = null;
					if (TransferTemDocLines.length > 0) {
						ordersPatchPayload = that.preparePatchPayloadForOrders(TransferTemDocLines);
					}
					var metrcData = jsonModel.getProperty("/metrcData");
					if (metrcData && metrcData.U_NACST === "X" && newPkgMETRCData.length > 0) {
						var metrcUrl = "/packages/v2/?licenseNumber=" + jsonModel.getProperty("/selectedLicense");
						jsonModel.setProperty("/busyView", true);
						that.callMetricsService(metrcUrl, "POST", newPkgMETRCData, function () {
							that.ordersCallTranferTemplate(ordersPatchPayload, sPackages, payloadTransfer, metricPayloadForTT, that);
						}, function (error) {
							sap.m.MessageToast.show(JSON.stringify(error));
							jsonModel.setProperty("/busyView", false);
						});

					} else {
						that.ordersCallTranferTemplate(ordersPatchPayload, sPackages, payloadTransfer, metricPayloadForTT, that);
					}
				}, 500);
			} else {
				jsonModel.setProperty("/busyView", false);
			}
		},

		ordersCallTranferTemplate: function (ordersPatchPayload, sPackages, payloadTransfer, metricPayloadForTT, that) {
			var newPkgBatchData = [];
			if (ordersPatchPayload && ordersPatchPayload.DocumentLines.length > 0) {
				var docEntry = that.selectedTableObj.DocEntry;
				that.updateServiecLayer("/b1s/v2/Orders(" + docEntry + ")", function () {
					var cObj;
					$.each(sPackages, function (lineNum, sObj) {
						if (sObj.NEWPKG !== undefined && sObj.NEWPKG !== "" && sObj.NEWPKG !== "Select a New Tag") {
							cObj = {...sObj
							};
							newPkgBatchData.push(sObj);
						}
					});

					that.pkgCount = newPkgBatchData.length;
					var newPkgBatchCalls = [];
					var jsonModel = that.getOwnerComponent().getModel("jsonModel");
					jsonModel.setProperty("/errorTxt", []);
					if (newPkgBatchData.length > 0) {
						$.each(newPkgBatchData, function (i, cObj) {
							that.newPkgForTranferB1Calls(cObj, that, payloadTransfer, metricPayloadForTT, newPkgBatchCalls);
						})
					} else {
						that.confirmCreateTrasferTemplate(payloadTransfer, metricPayloadForTT, that);
					}
				}.bind(that), ordersPatchPayload, "PATCH");
			} else {
				var batchCount = newPkgBatchData.length;
				if (batchCount > 0) {
					for (var i = 0; i < batchCount; i++) {
						that.updateServiecLayer(newPkgBatchData[i].url, function () {
							batchCount--;
							if (batchCount == 0) {
								that.confirmCreateTrasferTemplate(payloadTransfer, metricPayloadForTT, that);
							}

						}.bind(that), newPkgBatchData[i].data, "POST");
					}
				} else {
					that.confirmCreateTrasferTemplate(payloadTransfer, metricPayloadForTT, that);
				}
			}
		},
		confirmCreateTrasferTemplate: function (payloadTransfer, metricPayloadForTT, that) {
			if (!that.isTransferCallDone) {
				that.isTransferCallDone = true;
				if (payloadTransfer.DocumentLines.length > 0) {
					var jsonModel = this.getOwnerComponent().getModel("jsonModel");
					var metrcData = jsonModel.getProperty("/metrcData");
					if (metrcData && metrcData.U_NACST === "X") {
						//	var metrcUrl = "/packages/v1/change/locations?licenseNumber=" + jsonModel.getProperty("/selectedLicense");
						var metrcUrl = "/transfers/v2/templates/outgoing?licenseNumber=" + jsonModel.getProperty("/selectedLicense");
						that.callMetricsService(metrcUrl, "POST", metricPayloadForTT, function () {
							sap.m.MessageToast.show("METRC sync completed successfully");
							that.transTemInternalPostings(payloadTransfer, that.transTemDialog);
						}, function (error) {
							jsonModel.setProperty("/busyView", false);
							//	sap.m.MessageToast.show(JSON.stringify(error));
						});
					} else {
						that.transTemInternalPostings(payloadTransfer, that.transTemDialog);
					}
				} else {
					sap.m.MessageToast.show("Please select mandatory fields");
				}
			}
		},
		transTemInternalPostings: function (payloadTransfer, transTemDialog) {
			var that = this;
			that.updateServiecLayer("/b1s/v2/DeliveryNotes", function (evt) {
				sap.m.MessageToast.show("Template created successfully");
				var jsonModel = that.getOwnerComponent().getModel("jsonModel");
				var batchNumbersData = [];
				$.each(payloadTransfer.DocumentLines, function (i, sObj) {
					if (sObj.BatchNumbers.length > 0) {
						$.each(sObj.BatchNumbers, function (j, e) {
							batchNumbersData.push(e.BatchNumber);
						})

					}
				});
				var filters = this.getBatchNumbersData(batchNumbersData);
				jsonModel.setProperty("/busyView", true);
				that.readServiecLayer("/b1s/v2/sml.svc/CV_GH_BATCHQUERY_VW" + filters, function (data) {
					jsonModel.setProperty("/busyView", false);
					if (data.value.length > 0) {
						var batchDetailsData = [];

						$.each(payloadTransfer.DocumentLines, function (i, batches) {
							if (batches.BatchNumbers.length > 0) {
								var rObj = $.grep(data.value, function (lineObj) {
									if (batches.BatchNumbers[0].BatchNumber === lineObj.METRCUID) {
										return lineObj;
									}
								});
								if (rObj && rObj.length > 0) {
									batchDetailsData.push({
										url: "/b1s/v2/BatchNumberDetails(" + rObj[0].BatchAbsEntry + ")",
										data: {
											"Status": "bdsStatus_NotAccessible"
										},
										method: "PATCH"
									});
								}
							}
						});
						jsonModel.setProperty("/errorTxt", []);
						that.createBatchCall(batchDetailsData, function () {
							var errorTxt = jsonModel.getProperty("/errorTxt");
							if (errorTxt != undefined && errorTxt.length > 0) {
								that.getView().setBusy(false);
								jsonModel.setProperty("/busyView", false);
								sap.m.MessageBox.error(errorTxt.join("\n"));
							} else {
								that.loadMasterData();
								that.getModel("jsonModel").setProperty("/driverDataphoneNUM", "");
								that.getModel("jsonModel").setProperty("/shiptoInput", "");
								transTemDialog.close();
							}
						});

					}
				});
			}.bind(that), payloadTransfer, "POST", transTemDialog);

		},
		templateTransClose: function () {
			var transTemDialog = this.transTemDialog;
			sap.m.MessageBox.warning("Your entries will be lost when you leave this page.", {
				actions: ["Leave Page", "Cancel"],
				onClose: function (evt) {
					if (evt === "Leave Page") {
						transTemDialog.close();
					}
				}
			});
		},

		handleChange1: function (oEvent) {
			var sValue = oEvent.getParameter("value");
			var datatest = new Date(sValue);
			var dateFormat = sap.ui.core.format.DateFormat.getDateInstance({
				pattern: "MMM-dd-yyyy hh:mm a"
			});
			var newdateT = dateFormat.format(datatest);
			sap.ui.core.Fragment.byId("TransTem", "EstDeparture").setValue(newdateT);
		},
		handleChange2: function (oEvent) {
			var sValue = oEvent.getParameter("value");
			var datatest = new Date(sValue);
			var dateFormat = sap.ui.core.format.DateFormat.getDateInstance({
				pattern: "MMM-dd-yyyy hh:mm a"
			});
			var newdateT = dateFormat.format(datatest);
			sap.ui.core.Fragment.byId("TransTem", "EstArrival").setValue(newdateT);
		},

		rowSelectionChange: function (evt) {
			var sObj = evt.getParameter("rowContext").getObject();
			if (sObj.U_NSTUS === "Transfer Created") {
				var sIndex = evt.getParameter("rowIndex");
				evt.getSource().removeSelectionInterval(sIndex, sIndex);
				sap.m.MessageToast.show("Transfer is already created for the selected package");
			}
		},

		removefilters: function () {
			var filterTable = this.getView().byId("inTakeTable");
			var aColumns = filterTable.getColumns();
			for (var i = 0; i <= aColumns.length; i++) {
				filterTable.filter(aColumns[i], null);
				filterTable.sort(aColumns[i], null);
			}
			this.byId("searchFieldTable").removeAllTokens();
		},
		clearAllFilters: function () {
			this.removefilters();
			this.getView().byId("inTakeTable").clearSelection();
		},
		refreshData: function () {
			// this.clearAllFilters();
			this.byId("searchFieldTable").removeAllTokens();
			this.loadMasterData();
		},
		fillFilterLoad: function (elementC, removedText) {
			var orFilter = [];
			var andFilter = [];
			$.each(elementC.getTokens(), function (i, info) {
				var value = info.getText();
				if (value !== removedText) {
					orFilter.push(new sap.ui.model.Filter("DocNum", "EQ", value.toLowerCase())); //tag
					orFilter.push(new sap.ui.model.Filter("CreationDate", "Contains", value.toLowerCase())); //harvest batch 
					orFilter.push(new sap.ui.model.Filter("DocDueDate", "Contains", value.toLowerCase()));
					orFilter.push(new sap.ui.model.Filter("CardCode", "Contains", value.toLowerCase())); // location  
					orFilter.push(new sap.ui.model.Filter("CardName", "Contains", value.toLowerCase()));
					andFilter.push(new sap.ui.model.Filter({
						filters: orFilter,
						and: false,
						caseSensitive: false
					}));
				}
			});
			this.byId("inTakeTable").getBinding("rows").filter(andFilter);
		},
		onChanageNavigate: function () {
			var jsonModel = this.getOwnerComponent().getModel("jsonModel");
			var serLayerTargetUrl = jsonModel.getProperty("/target");
			var pageTo = this.byId("navigate").getSelectedKey();
			var AppNavigator;
			if (pageTo === "Strain") {
				AppNavigator = serLayerTargetUrl.Strain;
			}
			if (pageTo === "ClonePlanner") {
				AppNavigator = serLayerTargetUrl.ClonePlanner;
			}
			if (pageTo === "VegPlanner") {
				AppNavigator = serLayerTargetUrl.VegPlanner;
			}
			if (pageTo === "FlowerPlanner") {
				AppNavigator = serLayerTargetUrl.FlowerPlanner;
			}
			if (pageTo === "Harvest") {
				AppNavigator = serLayerTargetUrl.Harvest;
			}
			if (pageTo === "MotherPlanner") {
				AppNavigator = serLayerTargetUrl.MotherPlanner;
			}
			if (pageTo === "DestroyedPlants") {
				AppNavigator = serLayerTargetUrl.DestroyedPlants;
			}
			if (pageTo === "Waste") {
				AppNavigator = serLayerTargetUrl.Waste;
			}
			if (pageTo === "inTake") {
				AppNavigator = serLayerTargetUrl.inTake;
			}
			if (pageTo === "METRCTag") {
				AppNavigator = serLayerTargetUrl.METRCTag;
			}
			var oCrossAppNavigator = sap.ushell.Container.getService("CrossApplicationNavigation"); // get a handle on the global XAppNav service
			oCrossAppNavigator.toExternal({
				target: {
					shellHash: AppNavigator
				}
			});
		}

	});
});