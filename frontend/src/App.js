import React, { useState, useEffect, useMemo } from "react";
import "./App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import axios from "axios";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { Label } from "./components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "./components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";
import { Textarea } from "./components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./components/ui/select";
import { Trash2, Plus, Calculator, FileText, Package, Building2, Save, Eye, Download } from "lucide-react";
import { Badge } from "./components/ui/badge";
import { Separator } from "./components/ui/separator";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const BillCreator = () => {
  // Business Info State
  const [businessInfo, setBusinessInfo] = useState({
    id: crypto.randomUUID(),
    business_name: "",
    address: "",
    phone: "",
    email: "",
    logo_url: ""
  });

  // Customer Info State
  const [customerInfo, setCustomerInfo] = useState({
    name: "",
    address: "",
    phone: "",
    email: ""
  });

  // Bill Items State
  const [items, setItems] = useState([{
    id: crypto.randomUUID(),
    product_name: "",
    description: "",
    quantity: 1,
    rate: 0,
    amount: 0
  }]);

  // Calculation State
  const [discountPercent, setDiscountPercent] = useState(0);
  const [taxPercent, setTaxPercent] = useState(18);
  const [notes, setNotes] = useState("");
  const [savedProducts, setSavedProducts] = useState([]);
  const [savedBills, setSavedBills] = useState([]);
  const [currentView, setCurrentView] = useState("create");

  // Load saved data
  useEffect(() => {
    loadProducts();
    loadBills();
    loadBusinessInfo();
  }, []);

  const loadProducts = async () => {
    try {
      const response = await axios.get(`${API}/products`);
      setSavedProducts(response.data);
    } catch (error) {
      console.error("Error loading products:", error);
    }
  };

  const loadBills = async () => {
    try {
      const response = await axios.get(`${API}/bills`);
      setSavedBills(response.data);
    } catch (error) {
      console.error("Error loading bills:", error);
    }
  };

  const loadBusinessInfo = async () => {
    try {
      const response = await axios.get(`${API}/business`);
      if (response.data.length > 0) {
        setBusinessInfo(response.data[0]);
      }
    } catch (error) {
      console.error("Error loading business info:", error);
    }
  };

  // Auto-calculations with precise decimal handling
  const calculations = useMemo(() => {
    // Use precise decimal arithmetic to avoid floating point errors
    const subtotal = items.reduce((sum, item) => {
      const itemTotal = Math.round((item.quantity * item.rate) * 100) / 100;
      return Math.round((sum + itemTotal) * 100) / 100;
    }, 0);
    
    const discountAmount = Math.round((subtotal * discountPercent) / 100 * 100) / 100;
    const taxableAmount = Math.round((subtotal - discountAmount) * 100) / 100;
    const taxAmount = Math.round((taxableAmount * taxPercent) / 100 * 100) / 100;
    const total = Math.round((taxableAmount + taxAmount) * 100) / 100;

    return {
      subtotal: subtotal.toFixed(2),
      discountAmount: discountAmount.toFixed(2),
      taxAmount: taxAmount.toFixed(2),
      total: total.toFixed(2)
    };
  }, [items, discountPercent, taxPercent]);

  // Item Management
  const addItem = () => {
    setItems([...items, {
      id: crypto.randomUUID(),
      product_name: "",
      description: "",
      quantity: 1,
      rate: 0,
      amount: 0
    }]);
  };

  const removeItem = (id) => {
    setItems(items.filter(item => item.id !== id));
  };

  const updateItem = (id, field, value) => {
    setItems(items.map(item => {
      if (item.id === id) {
        const updatedItem = { ...item, [field]: value };
        if (field === 'quantity' || field === 'rate') {
          updatedItem.amount = updatedItem.quantity * updatedItem.rate;
        }
        return updatedItem;
      }
      return item;
    }));
  };

  const selectProduct = (itemId, productId) => {
    const product = savedProducts.find(p => p.id === productId);
    if (product) {
      updateItem(itemId, 'product_name', product.name);
      updateItem(itemId, 'description', product.description || '');
      updateItem(itemId, 'rate', product.default_rate);
    }
  };

  // Save functions
  const saveBill = async () => {
    try {
      const billData = {
        business_info: businessInfo,
        customer_info: customerInfo,
        items: items.filter(item => item.product_name.trim()),
        subtotal: parseFloat(calculations.subtotal),
        discount_percent: discountPercent,
        discount_amount: parseFloat(calculations.discountAmount),
        tax_percent: taxPercent,
        tax_amount: parseFloat(calculations.taxAmount),
        total: parseFloat(calculations.total),
        notes
      };

      const response = await axios.post(`${API}/bills`, billData);
      alert("Bill saved successfully!");
      loadBills();
      return response.data;
    } catch (error) {
      alert("Error saving bill: " + error.message);
    }
  };

  const saveProduct = async (item) => {
    if (!item.product_name.trim()) return;

    try {
      const productData = {
        name: item.product_name,
        description: item.description,
        default_rate: item.rate
      };

      await axios.post(`${API}/products`, productData);
      loadProducts();
      alert("Product saved for future use!");
    } catch (error) {
      alert("Error saving product: " + error.message);
    }
  };

  const saveBusinessInfo = async () => {
    try {
      await axios.post(`${API}/business`, businessInfo);
      alert("Business information saved!");
    } catch (error) {
      alert("Error saving business info: " + error.message);
    }
  };

  const BillPreview = ({ bill }) => (
    <Card className="max-w-4xl mx-auto">
      <CardContent className="p-8">
        {/* Header */}
        <div className="flex justify-between items-start mb-8">
          <div>
            <h1 className="text-3xl font-bold text-emerald-600 mb-2">{bill.business_info.business_name}</h1>
            <p className="text-gray-600">{bill.business_info.address}</p>
            <p className="text-gray-600">Phone: {bill.business_info.phone}</p>
            <p className="text-gray-600">Email: {bill.business_info.email}</p>
          </div>
          <div className="text-right">
            <h2 className="text-2xl font-bold mb-2">INVOICE</h2>
            <p className="text-lg font-semibold">{bill.bill_number}</p>
            <p className="text-gray-600">Date: {bill.date}</p>
          </div>
        </div>

        {/* Customer Info */}
        <div className="mb-8">
          <h3 className="font-semibold mb-2">Bill To:</h3>
          <p className="font-medium">{bill.customer_info.name}</p>
          {bill.customer_info.address && <p className="text-gray-600">{bill.customer_info.address}</p>}
          {bill.customer_info.phone && <p className="text-gray-600">Phone: {bill.customer_info.phone}</p>}
          {bill.customer_info.email && <p className="text-gray-600">Email: {bill.customer_info.email}</p>}
        </div>

        {/* Items Table */}
        <div className="mb-8">
          <table className="w-full border-collapse border border-gray-300">
            <thead>
              <tr className="bg-emerald-50">
                <th className="border border-gray-300 p-3 text-left">Item</th>
                <th className="border border-gray-300 p-3 text-center">Qty</th>
                <th className="border border-gray-300 p-3 text-right">Rate</th>
                <th className="border border-gray-300 p-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {bill.items.map((item) => (
                <tr key={item.id}>
                  <td className="border border-gray-300 p-3">
                    <div className="font-medium">{item.product_name}</div>
                    {item.description && <div className="text-sm text-gray-600">{item.description}</div>}
                  </td>
                  <td className="border border-gray-300 p-3 text-center">{item.quantity}</td>
                  <td className="border border-gray-300 p-3 text-right">₹{item.rate.toFixed(2)}</td>
                  <td className="border border-gray-300 p-3 text-right">₹{item.amount.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="flex justify-end">
          <div className="w-80">
            <div className="flex justify-between py-2">
              <span>Subtotal:</span>
              <span>₹{bill.subtotal.toFixed(2)}</span>
            </div>
            {bill.discount_amount > 0 && (
              <div className="flex justify-between py-2">
                <span>Discount ({bill.discount_percent}%):</span>
                <span>-₹{bill.discount_amount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between py-2">
              <span>Tax ({bill.tax_percent}%):</span>
              <span>₹{bill.tax_amount.toFixed(2)}</span>
            </div>
            <Separator className="my-2" />
            <div className="flex justify-between py-2 text-lg font-bold">
              <span>Total:</span>
              <span>₹{bill.total.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Notes */}
        {bill.notes && (
          <div className="mt-8">
            <h3 className="font-semibold mb-2">Notes:</h3>
            <p className="text-gray-600">{bill.notes}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 to-teal-50 p-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-emerald-600 mb-2">Quick Bill Auto Calculate</h1>
          <p className="text-gray-600 text-lg">Create professional bills in seconds with auto-calculation</p>
        </div>

        <Tabs value={currentView} onValueChange={setCurrentView} className="w-full">
          <TabsList className="grid w-full grid-cols-4 mb-6">
            <TabsTrigger value="create"><Calculator className="w-4 h-4 mr-2" />Create Bill</TabsTrigger>
            <TabsTrigger value="products"><Package className="w-4 h-4 mr-2" />Products</TabsTrigger>
            <TabsTrigger value="bills"><FileText className="w-4 h-4 mr-2" />Bills</TabsTrigger>
            <TabsTrigger value="business"><Building2 className="w-4 h-4 mr-2" />Business</TabsTrigger>
          </TabsList>

          <TabsContent value="create">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Bill Creation Form */}
              <div className="space-y-6">
                {/* Business Info */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Building2 className="w-5 h-5" />
                      Business Information
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label htmlFor="businessName">Business Name</Label>
                      <Input
                        id="businessName"
                        value={businessInfo.business_name}
                        onChange={(e) => setBusinessInfo(prev => ({ ...prev, business_name: e.target.value }))}
                        placeholder="Your Business Name"
                      />
                    </div>
                    <div>
                      <Label htmlFor="businessAddress">Address</Label>
                      <Textarea
                        id="businessAddress"
                        value={businessInfo.address}
                        onChange={(e) => setBusinessInfo(prev => ({ ...prev, address: e.target.value }))}
                        placeholder="Business Address"
                        rows={2}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="businessPhone">Phone</Label>
                        <Input
                          id="businessPhone"
                          value={businessInfo.phone}
                          onChange={(e) => setBusinessInfo(prev => ({ ...prev, phone: e.target.value }))}
                          placeholder="Phone Number"
                        />
                      </div>
                      <div>
                        <Label htmlFor="businessEmail">Email</Label>
                        <Input
                          id="businessEmail"
                          value={businessInfo.email}
                          onChange={(e) => setBusinessInfo(prev => ({ ...prev, email: e.target.value }))}
                          placeholder="Email Address"
                        />
                      </div>
                    </div>
                    <Button onClick={saveBusinessInfo} variant="outline" size="sm">
                      <Save className="w-4 h-4 mr-2" />
                      Save Business Info
                    </Button>
                  </CardContent>
                </Card>

                {/* Customer Info */}
                <Card>
                  <CardHeader>
                    <CardTitle>Customer Information</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label htmlFor="customerName">Customer Name *</Label>
                      <Input
                        id="customerName"
                        value={customerInfo.name}
                        onChange={(e) => setCustomerInfo(prev => ({ ...prev, name: e.target.value }))}
                        placeholder="Customer Name"
                      />
                    </div>
                    <div>
                      <Label htmlFor="customerAddress">Address</Label>
                      <Input
                        id="customerAddress"
                        value={customerInfo.address}
                        onChange={(e) => setCustomerInfo(prev => ({ ...prev, address: e.target.value }))}
                        placeholder="Customer Address"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="customerPhone">Phone</Label>
                        <Input
                          id="customerPhone"
                          value={customerInfo.phone}
                          onChange={(e) => setCustomerInfo(prev => ({ ...prev, phone: e.target.value }))}
                          placeholder="Phone Number"
                        />
                      </div>
                      <div>
                        <Label htmlFor="customerEmail">Email</Label>
                        <Input
                          id="customerEmail"
                          value={customerInfo.email}
                          onChange={(e) => setCustomerInfo(prev => ({ ...prev, email: e.target.value }))}
                          placeholder="Email Address"
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Items */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      Products/Services
                      <Button onClick={addItem} size="sm">
                        <Plus className="w-4 h-4 mr-2" />
                        Add Item
                      </Button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {items.map((item, index) => (
                      <div key={item.id} className="border rounded-lg p-4 space-y-4">
                        <div className="flex items-center justify-between">
                          <Badge variant="outline">Item #{index + 1}</Badge>
                          <div className="flex gap-2">
                            <Button
                              onClick={() => saveProduct(item)}
                              variant="ghost"
                              size="sm"
                              disabled={!item.product_name.trim()}
                            >
                              <Save className="w-4 h-4" />
                            </Button>
                            <Button
                              onClick={() => removeItem(item.id)}
                              variant="ghost"
                              size="sm"
                              disabled={items.length === 1}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <Label>Product/Service</Label>
                            <Input
                              value={item.product_name}
                              onChange={(e) => updateItem(item.id, 'product_name', e.target.value)}
                              placeholder="Product or service name"
                            />
                          </div>
                          <div>
                            <Label>Quick Select</Label>
                            <Select onValueChange={(value) => selectProduct(item.id, value)}>
                              <SelectTrigger>
                                <SelectValue placeholder="Select saved product" />
                              </SelectTrigger>
                              <SelectContent>
                                {savedProducts.map((product) => (
                                  <SelectItem key={product.id} value={product.id}>
                                    {product.name} - ₹{product.default_rate}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        <div>
                          <Label>Description</Label>
                          <Input
                            value={item.description}
                            onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                            placeholder="Optional description"
                          />
                        </div>

                        <div className="grid grid-cols-3 gap-4">
                          <div>
                            <Label>Quantity</Label>
                            <Input
                              type="number"
                              value={item.quantity}
                              onChange={(e) => updateItem(item.id, 'quantity', parseFloat(e.target.value) || 0)}
                              min="0"
                              step="0.1"
                            />
                          </div>
                          <div>
                            <Label>Rate (₹)</Label>
                            <Input
                              type="number"
                              value={item.rate}
                              onChange={(e) => updateItem(item.id, 'rate', parseFloat(e.target.value) || 0)}
                              min="0"
                              step="0.01"
                            />
                          </div>
                          <div>
                            <Label>Amount (₹)</Label>
                            <Input
                              value={`₹${item.amount.toFixed(2)}`}
                              readOnly
                              className="bg-gray-50"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                {/* Calculations */}
                <Card>
                  <CardHeader>
                    <CardTitle>Calculations</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label>Discount (%)</Label>
                        <Input
                          type="number"
                          value={discountPercent}
                          onChange={(e) => setDiscountPercent(parseFloat(e.target.value) || 0)}
                          min="0"
                          max="100"
                          step="0.1"
                        />
                      </div>
                      <div>
                        <Label>Tax (%)</Label>
                        <Input
                          type="number"
                          value={taxPercent}
                          onChange={(e) => setTaxPercent(parseFloat(e.target.value) || 0)}
                          min="0"
                          max="100"
                          step="0.1"
                        />
                      </div>
                    </div>

                    <div>
                      <Label>Notes</Label>
                      <Textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Additional notes or terms"
                        rows={3}
                      />
                    </div>

                    <div className="bg-emerald-50 p-4 rounded-lg space-y-2">
                      <div className="flex justify-between">
                        <span>Subtotal:</span>
                        <span className="font-medium">₹{calculations.subtotal}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Discount:</span>
                        <span className="font-medium">-₹{calculations.discountAmount}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Tax:</span>
                        <span className="font-medium">₹{calculations.taxAmount}</span>
                      </div>
                      <Separator />
                      <div className="flex justify-between text-lg font-bold">
                        <span>Total:</span>
                        <span>₹{calculations.total}</span>
                      </div>
                    </div>

                    <Button onClick={saveBill} className="w-full" size="lg">
                      <Save className="w-4 h-4 mr-2" />
                      Save Bill
                    </Button>
                  </CardContent>
                </Card>
              </div>

              {/* Live Preview */}
              <div className="lg:sticky lg:top-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Eye className="w-5 h-5" />
                      Live Preview
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {businessInfo.business_name && customerInfo.name ? (
                      <div className="text-sm">
                        <BillPreview bill={{
                          id: "preview",
                          bill_number: "PREVIEW",
                          date: new Date().toLocaleDateString(),
                          business_info: businessInfo,
                          customer_info: customerInfo,
                          items: items.filter(item => item.product_name.trim()),
                          subtotal: parseFloat(calculations.subtotal),
                          discount_percent: discountPercent,
                          discount_amount: parseFloat(calculations.discountAmount),
                          tax_percent: taxPercent,
                          tax_amount: parseFloat(calculations.taxAmount),
                          total: parseFloat(calculations.total),
                          notes
                        }} />
                      </div>
                    ) : (
                      <div className="text-center text-gray-500 py-8">
                        <FileText className="w-16 h-16 mx-auto mb-4 opacity-50" />
                        <p>Fill in business and customer information to see preview</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="products">
            <Card>
              <CardHeader>
                <CardTitle>Saved Products & Services</CardTitle>
              </CardHeader>
              <CardContent>
                {savedProducts.length > 0 ? (
                  <div className="space-y-4">
                    {savedProducts.map((product) => (
                      <div key={product.id} className="flex items-center justify-between p-4 border rounded-lg">
                        <div>
                          <h3 className="font-medium">{product.name}</h3>
                          {product.description && <p className="text-sm text-gray-600">{product.description}</p>}
                          <p className="text-sm text-emerald-600 font-medium">₹{product.default_rate}</p>
                        </div>
                        <Button
                          onClick={() => axios.delete(`${API}/products/${product.id}`).then(loadProducts)}
                          variant="ghost"
                          size="sm"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center text-gray-500 py-8">
                    <Package className="w-16 h-16 mx-auto mb-4 opacity-50" />
                    <p>No saved products yet. Save products from the bill creation form.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="bills">
            <Card>
              <CardHeader>
                <CardTitle>Saved Bills</CardTitle>
              </CardHeader>
              <CardContent>
                {savedBills.length > 0 ? (
                  <div className="space-y-4">
                    {savedBills.map((bill) => (
                      <div key={bill.id} className="p-4 border rounded-lg">
                        <div className="flex items-center justify-between mb-2">
                          <div>
                            <h3 className="font-medium">{bill.bill_number}</h3>
                            <p className="text-sm text-gray-600">{bill.customer_info.name}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-medium">₹{bill.total.toFixed(2)}</p>
                            <p className="text-sm text-gray-600">{bill.date}</p>
                          </div>
                        </div>
                        <Badge variant="outline">{bill.status}</Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center text-gray-500 py-8">
                    <FileText className="w-16 h-16 mx-auto mb-4 opacity-50" />
                    <p>No bills saved yet. Create your first bill!</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="business">
            <Card>
              <CardHeader>
                <CardTitle>Business Profile</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="businessName2">Business Name</Label>
                  <Input
                    id="businessName2"
                    value={businessInfo.business_name}
                    onChange={(e) => setBusinessInfo(prev => ({ ...prev, business_name: e.target.value }))}
                    placeholder="Your Business Name"
                  />
                </div>
                <div>
                  <Label htmlFor="businessAddress2">Address</Label>
                  <Textarea
                    id="businessAddress2"
                    value={businessInfo.address}
                    onChange={(e) => setBusinessInfo(prev => ({ ...prev, address: e.target.value }))}
                    placeholder="Business Address"
                    rows={3}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="businessPhone2">Phone</Label>
                    <Input
                      id="businessPhone2"
                      value={businessInfo.phone}
                      onChange={(e) => setBusinessInfo(prev => ({ ...prev, phone: e.target.value }))}
                      placeholder="Phone Number"
                    />
                  </div>
                  <div>
                    <Label htmlFor="businessEmail2">Email</Label>
                    <Input
                      id="businessEmail2"
                      value={businessInfo.email}
                      onChange={(e) => setBusinessInfo(prev => ({ ...prev, email: e.target.value }))}
                      placeholder="Email Address"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="businessLogo">Logo URL (Optional)</Label>
                  <Input
                    id="businessLogo"
                    value={businessInfo.logo_url}
                    onChange={(e) => setBusinessInfo(prev => ({ ...prev, logo_url: e.target.value }))}
                    placeholder="https://example.com/logo.png"
                  />
                </div>
                <Button onClick={saveBusinessInfo} className="w-full">
                  <Save className="w-4 h-4 mr-2" />
                  Save Business Information
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<BillCreator />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;