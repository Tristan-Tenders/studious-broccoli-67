var express = require('express')
var multer = require('multer')
var path = require('path')
var fs = require('fs')

var app = express()

if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads')
}

var storage = multer.diskStorage({
  destination: function(req, file, cb) {
    cb(null, 'uploads/')
  },
  filename: function(req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname))
  }
})

var upload = multer({ storage: storage })

app.use(express.static('public'))
app.use('/uploads', express.static('uploads'))

app.get('/api/photos', function(req, res) {
  console.log('someone requested photos')
  var files = fs.readdirSync('uploads').filter(function(f) {
    return f.match(/\.(jpg|jpeg|png|gif|webp)$/i)
  })
  var photos = []
  for (var i = 0; i < files.length; i++) {
    var stat = fs.statSync('uploads/' + files[i])
    photos.push({
      filename: files[i],
      url: '/uploads/' + files[i],
      uploadedAt: stat.mtime
    })
  }
  photos.sort(function(a, b) { return new Date(b.uploadedAt) - new Date(a.uploadedAt) })
  res.json(photos)
})

app.post('/api/photos', upload.array('photos', 50), function(req, res) {
  console.log('uploaded ' + req.files.length + ' files')
  var uploaded = req.files.map(function(f) {
    return { filename: f.filename, url: '/uploads/' + f.filename }
  })
  res.json({ uploaded: uploaded })
})

app.delete('/api/photos/:filename', function(req, res) {
  var file = 'uploads/' + req.params.filename
  fs.unlinkSync(file)
  res.json({ deleted: req.params.filename })
})

app.listen(3000, function() {
  console.log('running on http://localhost:3000/')
})
